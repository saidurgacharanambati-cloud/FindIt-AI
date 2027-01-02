import { getSupabaseAdmin } from '../config/supabase.js'
import { HttpError } from '../middleware/error.middleware.js'
import { notificationAgent } from './ai.service.js'
import { getItemById } from './items.service.js'

const activeItemApprovals = new Set()

function requireSupabase() {
  const supabase = getSupabaseAdmin()
  if (!supabase) {
    throw new HttpError(
      503,
      'Supabase PostgreSQL is not configured on the server. Add SUPABASE_URL and SUPABASE_SECRET_KEY in server/.env.',
    )
  }
  return supabase
}

export function assertCanSubmitClaim(item, user) {
  if (!user?.id) {
    throw new HttpError(401, 'Authentication required.')
  }
  if (item.reporterId === user.id) {
    throw new HttpError(400, 'You cannot submit a claim on your own listing.')
  }
  if (item.status === 'resolved') {
    throw new HttpError(400, 'This item has already been resolved.')
  }
}

export function assertCanReviewClaim(claim, reviewer) {
  if (!reviewer?.id) {
    throw new HttpError(401, 'Authentication required.')
  }
  if (claim.claimantId === reviewer.id && reviewer.role !== 'admin') {
    throw new HttpError(403, 'Claimants cannot review or approve their own claims.')
  }
  if (claim.ownerId !== reviewer.id && reviewer.role !== 'admin') {
    throw new HttpError(403, 'Only the item reporter or an administrator can review this claim.')
  }
  if (claim.status !== 'pending') {
    throw new HttpError(400, `This claim has already been ${claim.status}.`)
  }
}

export function acquireItemApprovalLock(itemId) {
  if (activeItemApprovals.has(itemId)) {
    throw new HttpError(
      409,
      'Another approval for this item is already in progress. Please refresh and try again.',
    )
  }
  activeItemApprovals.add(itemId)
  return () => {
    activeItemApprovals.delete(itemId)
  }
}

async function hydrateClaims(supabase, rows, viewer = null) {
  if (!rows || rows.length === 0) return []

  const claimIds = rows.map((r) => r.id)
  const userIds = [...new Set(rows.flatMap((r) => [r.owner_id, r.claimant_id]))]
  const lostIds = rows.filter((r) => r.item_type === 'lost').map((r) => r.lost_item_id)
  const foundIds = rows.filter((r) => r.item_type === 'found').map((r) => r.found_item_id)

  const [{ data: profiles }, { data: responses }, { data: lostItems }, { data: foundItems }] =
    await Promise.all([
      supabase.from('profiles').select('id, full_name, email').in('id', userIds),
      supabase
        .from('verification_responses')
        .select('claim_id, answer_text')
        .in('claim_id', claimIds),
      lostIds.length > 0
        ? supabase.from('lost_items').select('*').in('id', lostIds)
        : Promise.resolve({ data: [] }),
      foundIds.length > 0
        ? supabase.from('found_items').select('*').in('id', foundIds)
        : Promise.resolve({ data: [] }),
    ])

  const profileMap = new Map((profiles || []).map((p) => [p.id, p]))
  const responseMap = new Map((responses || []).map((r) => [r.claim_id, r.answer_text]))
  const lostMap = new Map((lostItems || []).map((i) => [i.id, i]))
  const foundMap = new Map((foundItems || []).map((i) => [i.id, i]))

  return rows.map((row) => {
    const itemId = row.item_type === 'lost' ? row.lost_item_id : row.found_item_id
    const itemRow = row.item_type === 'lost' ? lostMap.get(itemId) : foundMap.get(itemId)
    const itemTitle = itemRow?.title
    const owner = profileMap.get(row.owner_id)
    const claimant = profileMap.get(row.claimant_id)

    const isApproved = row.status === 'approved'
    const isOwnerOrAdmin = Boolean(
      viewer?.id && (viewer.id === row.owner_id || viewer.role === 'admin'),
    )
    const canSeeAuthorizedLocation = isApproved || isOwnerOrAdmin

    let authorizedLocation = null
    const recStatus = itemRow?.recovery_location_status || 'at_found_location'
    if (canSeeAuthorizedLocation && itemRow) {
      const hasRecoveryCoords =
        row.item_type === 'found' &&
        itemRow.recovery_latitude != null &&
        itemRow.recovery_longitude != null
      const isMoved = row.item_type === 'found' && recStatus === 'moved_to_safe_location'
      const isHandedOver = row.item_type === 'found' && recStatus === 'handed_over'

      let navLat = null
      let navLng = null
      if (!isHandedOver) {
        if (hasRecoveryCoords) {
          navLat = Number(itemRow.recovery_latitude)
          navLng = Number(itemRow.recovery_longitude)
        } else if (!isMoved && itemRow.latitude != null && itemRow.longitude != null) {
          navLat = Number(itemRow.latitude)
          navLng = Number(itemRow.longitude)
        }
      }

      authorizedLocation = {
        building: itemRow.building || '',
        locationName: itemRow.location_name || '',
        locationDescription: itemRow.location_description || '',
        latitude: navLat,
        longitude: navLng,
        recoveryLocationStatus: recStatus,
        recoveryLocationDescription: itemRow.recovery_location_description || '',
        isRecoveryLocation: hasRecoveryCoords || isMoved,
      }
    }

    return {
      id: row.id,
      itemId,
      itemType: row.item_type,
      itemTitle: itemTitle || 'Campus Item',
      ownerId: row.owner_id,
      ownerName: owner?.full_name || 'Item Holder',
      ...(isApproved && owner?.email ? { ownerEmail: owner.email } : {}),
      claimantId: row.claimant_id,
      claimantName: claimant?.full_name || 'Campus User',
      ...(isApproved && claimant?.email ? { claimantEmail: claimant.email } : {}),
      verificationAnswer: responseMap.get(row.id) || '',
      message: row.message || '',
      status: row.status,
      ...(isOwnerOrAdmin ? { aiAssessment: row.ai_assessment || null } : {}),
      ...(authorizedLocation ? { authorizedLocation } : {}),
      recoveryLocationStatus: recStatus,
      reviewerNote: row.reviewer_note || '',
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }
  })
}

export async function createClaim({ itemId, verificationAnswer, message }, user) {
  const supabase = requireSupabase()

  if (!itemId) {
    throw new HttpError(400, 'itemId is required.')
  }

  const item = await getItemById(itemId, user)
  assertCanSubmitClaim(item, user)

  const idColumn = item.type === 'lost' ? 'lost_item_id' : 'found_item_id'
  const { data: existingClaims } = await supabase
    .from('ownership_claims')
    .select('id, status')
    .eq('item_type', item.type)
    .eq(idColumn, item.id)
    .eq('claimant_id', user.id)

  if ((existingClaims || []).some((c) => c.status === 'pending')) {
    throw new HttpError(409, 'You already have a pending claim for this item.')
  }

  const cleanAnswer = String(verificationAnswer || '').trim()
  const cleanMessage = String(message || '').trim()
  if (!cleanAnswer && !cleanMessage) {
    throw new HttpError(400, 'Provide verification details or a message for the reporter.')
  }

  const { data: createdClaim, error: insertError } = await supabase
    .from('ownership_claims')
    .insert({
      item_type: item.type,
      lost_item_id: item.type === 'lost' ? item.id : null,
      found_item_id: item.type === 'found' ? item.id : null,
      owner_id: item.reporterId,
      claimant_id: user.id,
      message: cleanMessage.slice(0, 500),
      status: 'pending',
    })
    .select()
    .single()

  if (insertError) {
    throw new HttpError(500, `Failed to submit claim: ${insertError.message}`)
  }

  if (cleanAnswer) {
    const { error: responseError } = await supabase.from('verification_responses').insert({
      claim_id: createdClaim.id,
      question_id: item.verificationQuestionId || null,
      respondent_id: user.id,
      answer_text: cleanAnswer.slice(0, 1000),
    })

    if (responseError) {
      await supabase.from('ownership_claims').delete().eq('id', createdClaim.id)
      throw new HttpError(500, `Failed to save verification response: ${responseError.message}`)
    }
  }

  await notificationAgent({
    userId: item.reporterId,
    title: 'New Claim Received',
    body: `${user.name} submitted a claim for "${item.title}".`,
    type: 'claim_received',
    itemId: item.id,
    itemType: item.type,
    claimId: createdClaim.id,
  })

  const [hydrated] = await hydrateClaims(supabase, [createdClaim], user)
  return hydrated
}

export async function listClaimsForUser(userId, viewer = { id: userId, role: 'student' }) {
  const supabase = requireSupabase()

  const [
    { data: incomingRows, error: inErr },
    { data: outgoingRows, error: outErr },
    { data: recoveryRows },
  ] = await Promise.all([
    supabase
      .from('ownership_claims')
      .select('*')
      .eq('owner_id', userId)
      .order('created_at', { ascending: false }),
    supabase
      .from('ownership_claims')
      .select('*')
      .eq('claimant_id', userId)
      .order('created_at', { ascending: false }),
    supabase
      .from('recovery_records')
      .select('*')
      .or(`owner_id.eq.${userId},claimant_id.eq.${userId}`)
      .order('recovered_at', { ascending: false }),
  ])

  if (inErr || outErr) {
    throw new HttpError(500, inErr?.message || outErr?.message)
  }

  const [incoming, outgoing] = await Promise.all([
    hydrateClaims(supabase, incomingRows || [], viewer),
    hydrateClaims(supabase, outgoingRows || [], viewer),
  ])

  return {
    incoming,
    outgoing,
    recoveries: (recoveryRows || []).map((row) => ({
      id: row.id,
      claimId: row.claim_id,
      itemType: row.item_type,
      itemId: row.item_type === 'lost' ? row.lost_item_id : row.found_item_id,
      ownerId: row.owner_id,
      claimantId: row.claimant_id,
      handoverNotes: row.handover_notes || '',
      recoveredAt: row.recovered_at,
    })),
  }
}

export async function getClaimById(claimId, viewer = null) {
  const supabase = requireSupabase()
  const { data, error } = await supabase
    .from('ownership_claims')
    .select('*')
    .eq('id', claimId)
    .maybeSingle()

  if (error) {
    throw new HttpError(500, error.message)
  }
  if (!data) {
    throw new HttpError(404, 'Claim not found.')
  }

  const [hydrated] = await hydrateClaims(supabase, [data], viewer)
  return hydrated
}

export async function saveClaimAiAssessment(claimId, assessment) {
  const supabase = requireSupabase()
  await supabase
    .from('ownership_claims')
    .update({ ai_assessment: assessment })
    .eq('id', claimId)
}

export async function reviewClaim(claimId, { status, reviewerNote }, reviewer) {
  const supabase = requireSupabase()

  if (!['approved', 'rejected'].includes(status)) {
    throw new HttpError(400, 'Status must be "approved" or "rejected".')
  }

  const claim = await getClaimById(claimId, reviewer)
  assertCanReviewClaim(claim, reviewer)

  const releaseLock =
    status === 'approved' ? acquireItemApprovalLock(claim.itemId) : () => {}

  try {
    if (status === 'approved') {
      const targetItem = await getItemById(claim.itemId, reviewer, { type: claim.itemType })
      if (targetItem.status === 'resolved') {
        throw new HttpError(409, 'This item has already been resolved by another claim.')
      }
    }

    const cleanNote = String(reviewerNote || '').trim().slice(0, 300)
    const now = new Date().toISOString()

    const { data: updatedClaimRow, error: updateClaimError } = await supabase
      .from('ownership_claims')
      .update({
        status,
        reviewer_note: cleanNote,
        reviewed_by: reviewer.id,
        reviewed_at: now,
      })
      .eq('id', claimId)
      .eq('status', 'pending')
      .select('id')
      .maybeSingle()

    if (updateClaimError) {
      if (updateClaimError.code === '23505') {
        throw new HttpError(409, 'Another claim has already been approved for this item.')
      }
      throw new HttpError(500, `Failed to update claim: ${updateClaimError.message}`)
    }
    if (!updatedClaimRow) {
      throw new HttpError(409, 'This claim has already been reviewed.')
    }

    if (status === 'approved') {
      const itemTable = claim.itemType === 'lost' ? 'lost_items' : 'found_items'
      const idColumn = claim.itemType === 'lost' ? 'lost_item_id' : 'found_item_id'

      const { data: resolvedRow, error: resolveError } = await supabase
        .from(itemTable)
        .update({ status: 'resolved' })
        .eq('id', claim.itemId)
        .neq('status', 'resolved')
        .select('id')
        .maybeSingle()

      if (resolveError || !resolvedRow) {
        await supabase
          .from('ownership_claims')
          .update({
            status: 'pending',
            reviewer_note: '',
            reviewed_by: null,
            reviewed_at: null,
          })
          .eq('id', claimId)
        throw new HttpError(409, 'Another claim has already resolved this item.')
      }

      const { error: recoveryError } = await supabase.from('recovery_records').insert({
        claim_id: claimId,
        item_type: claim.itemType,
        lost_item_id: claim.itemType === 'lost' ? claim.itemId : null,
        found_item_id: claim.itemType === 'found' ? claim.itemId : null,
        owner_id: claim.ownerId,
        claimant_id: claim.claimantId,
        handover_notes: cleanNote,
        verified_by: reviewer.id,
      })

      if (recoveryError) {
        await supabase.from(itemTable).update({ status: 'open' }).eq('id', claim.itemId)
        await supabase
          .from('ownership_claims')
          .update({
            status: 'pending',
            reviewer_note: '',
            reviewed_by: null,
            reviewed_at: null,
          })
          .eq('id', claimId)
        if (recoveryError.code === '23505') {
          throw new HttpError(409, 'A recovery record already exists for this item.')
        }
        throw new HttpError(500, `Failed to record recovery: ${recoveryError.message}`)
      }

      await supabase
        .from('ownership_claims')
        .update({
          status: 'rejected',
          reviewer_note: 'Another claim was approved for this item.',
          reviewed_by: reviewer.id,
          reviewed_at: now,
        })
        .eq('item_type', claim.itemType)
        .eq(idColumn, claim.itemId)
        .eq('status', 'pending')
        .neq('id', claimId)
    }

    if (reviewer.role === 'admin' && claim.ownerId !== reviewer.id) {
      await supabase.from('admin_activity_logs').insert({
        admin_id: reviewer.id,
        action: `claim_${status}`,
        target_table: 'ownership_claims',
        target_id: claimId,
        details: { itemId: claim.itemId, reviewerNote: cleanNote },
      })
    }

    await notificationAgent({
      userId: claim.claimantId,
      title: status === 'approved' ? 'Claim Approved!' : 'Claim Update',
      body:
        status === 'approved'
          ? `Your claim for "${claim.itemTitle}" was approved. Contact ${claim.ownerName} to arrange campus handover.`
          : `Your claim for "${claim.itemTitle}" was declined.`,
      type: status === 'approved' ? 'claim_approved' : 'claim_rejected',
      itemId: claim.itemId,
      itemType: claim.itemType,
      claimId,
    })

    return getClaimById(claimId, reviewer)
  } finally {
    releaseLock()
  }
}
