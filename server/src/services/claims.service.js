import { getSupabaseAdmin } from '../config/supabase.js'
import { HttpError } from '../middleware/error.middleware.js'
import { notificationAgent } from './ai.service.js'
import { getItemById } from './items.service.js'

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

async function hydrateClaims(supabase, rows) {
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
        ? supabase.from('lost_items').select('id, title').in('id', lostIds)
        : Promise.resolve({ data: [] }),
      foundIds.length > 0
        ? supabase.from('found_items').select('id, title').in('id', foundIds)
        : Promise.resolve({ data: [] }),
    ])

  const profileMap = new Map((profiles || []).map((p) => [p.id, p]))
  const responseMap = new Map((responses || []).map((r) => [r.claim_id, r.answer_text]))
  const lostMap = new Map((lostItems || []).map((i) => [i.id, i.title]))
  const foundMap = new Map((foundItems || []).map((i) => [i.id, i.title]))

  return rows.map((row) => {
    const itemId = row.item_type === 'lost' ? row.lost_item_id : row.found_item_id
    const itemTitle =
      row.item_type === 'lost' ? lostMap.get(itemId) : foundMap.get(itemId)
    const owner = profileMap.get(row.owner_id)
    const claimant = profileMap.get(row.claimant_id)

    const isApproved = row.status === 'approved'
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
      aiAssessment: row.ai_assessment || null,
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
  if (item.reporterId === user.id) {
    throw new HttpError(400, 'You cannot submit a claim on your own listing.')
  }
  if (item.status === 'resolved') {
    throw new HttpError(400, 'This item has already been resolved.')
  }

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
    await supabase.from('verification_responses').insert({
      claim_id: createdClaim.id,
      question_id: item.verificationQuestionId || null,
      respondent_id: user.id,
      answer_text: cleanAnswer.slice(0, 1000),
    })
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

  const [hydrated] = await hydrateClaims(supabase, [createdClaim])
  return hydrated
}

export async function listClaimsForUser(userId) {
  const supabase = requireSupabase()

  const [{ data: incomingRows, error: inErr }, { data: outgoingRows, error: outErr }] =
    await Promise.all([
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
    ])

  if (inErr || outErr) {
    throw new HttpError(500, inErr?.message || outErr?.message)
  }

  const [incoming, outgoing] = await Promise.all([
    hydrateClaims(supabase, incomingRows || []),
    hydrateClaims(supabase, outgoingRows || []),
  ])

  return { incoming, outgoing }
}

export async function getClaimById(claimId) {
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

  const [hydrated] = await hydrateClaims(supabase, [data])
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

  const claim = await getClaimById(claimId)
  if (claim.ownerId !== reviewer.id && reviewer.role !== 'admin') {
    throw new HttpError(403, 'Only the item reporter or an administrator can review this claim.')
  }
  if (claim.status !== 'pending') {
    throw new HttpError(400, `This claim has already been ${claim.status}.`)
  }

  const cleanNote = String(reviewerNote || '').trim().slice(0, 300)
  const now = new Date().toISOString()

  const { error: updateClaimError } = await supabase
    .from('ownership_claims')
    .update({
      status,
      reviewer_note: cleanNote,
      reviewed_by: reviewer.id,
      reviewed_at: now,
    })
    .eq('id', claimId)

  if (updateClaimError) {
    throw new HttpError(500, `Failed to update claim: ${updateClaimError.message}`)
  }

  if (status === 'approved') {
    const itemTable = claim.itemType === 'lost' ? 'lost_items' : 'found_items'
    const idColumn = claim.itemType === 'lost' ? 'lost_item_id' : 'found_item_id'

    await supabase.from(itemTable).update({ status: 'resolved' }).eq('id', claim.itemId)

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

    await supabase.from('recovery_records').insert({
      claim_id: claimId,
      item_type: claim.itemType,
      lost_item_id: claim.itemType === 'lost' ? claim.itemId : null,
      found_item_id: claim.itemType === 'found' ? claim.itemId : null,
      owner_id: claim.ownerId,
      claimant_id: claim.claimantId,
      handover_notes: cleanNote,
      verified_by: reviewer.id,
    })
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

  return getClaimById(claimId)
}
