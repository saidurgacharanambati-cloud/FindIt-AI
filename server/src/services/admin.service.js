import { getSupabaseAdmin } from '../config/supabase.js'
import { HttpError } from '../middleware/error.middleware.js'
import { ITEM_CATEGORIES } from './ai.service.js'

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

export async function getAdminOverview() {
  const supabase = requireSupabase()

  const [
    { count: usersCount },
    { data: lostRows },
    { data: foundRows },
    { data: claimRows },
    { data: recoveryRows },
    { data: userRows },
    { data: logs },
  ] = await Promise.all([
    supabase.from('profiles').select('id', { count: 'exact', head: true }),
    supabase
      .from('lost_items')
      .select('id, title, category, status, building, created_at, reporter_id')
      .order('created_at', { ascending: false })
      .limit(100),
    supabase
      .from('found_items')
      .select('id, title, category, status, building, created_at, reporter_id')
      .order('created_at', { ascending: false })
      .limit(100),
    supabase
      .from('ownership_claims')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(50),
    supabase
      .from('recovery_records')
      .select('*')
      .order('recovered_at', { ascending: false })
      .limit(30),
    supabase
      .from('profiles')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(50),
    supabase
      .from('admin_activity_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(30),
  ])

  const lostList = lostRows || []
  const foundList = foundRows || []
  const claimsList = claimRows || []
  const recoveriesList = recoveryRows || []
  const usersList = userRows || []

  const userMap = new Map(usersList.map((u) => [u.id, u]))
  const itemTitleMap = new Map([
    ...lostList.map((i) => [i.id, i.title]),
    ...foundList.map((i) => [i.id, i.title]),
  ])

  const categoryMap = new Map(
    ITEM_CATEGORIES.map((category) => [category, { category, lost: 0, found: 0, total: 0 }]),
  )
  for (const row of lostList) {
    const entry = categoryMap.get(row.category) || categoryMap.get('Other')
    entry.lost += 1
    entry.total += 1
  }
  for (const row of foundList) {
    const entry = categoryMap.get(row.category) || categoryMap.get('Other')
    entry.found += 1
    entry.total += 1
  }

  const pendingClaims = claimsList.filter((c) => c.status === 'pending').length
  const approvedClaims = claimsList.filter((c) => c.status === 'approved').length
  const rejectedClaims = claimsList.filter((c) => c.status === 'rejected').length
  const resolvedItems =
    lostList.filter((i) => i.status === 'resolved').length +
    foundList.filter((i) => i.status === 'resolved').length

  return {
    metrics: {
      users: usersCount || usersList.length,
      lostItems: lostList.length,
      foundItems: foundList.length,
      openItems: lostList.length + foundList.length - resolvedItems,
      resolvedItems,
      pendingClaims,
      approvedClaims,
      rejectedClaims,
      recoveries: recoveriesList.length,
    },
    categoryBreakdown: [...categoryMap.values()],
    users: usersList.map((u) => ({
      id: u.id,
      name: u.full_name,
      email: u.email,
      role: u.role,
      collegeName: u.college_name || '',
      department: u.department || '',
      createdAt: u.created_at,
    })),
    claims: claimsList.map((c) => {
      const itemId = c.item_type === 'lost' ? c.lost_item_id : c.found_item_id
      return {
        id: c.id,
        itemId,
        itemType: c.item_type,
        itemTitle: itemTitleMap.get(itemId) || 'Campus Item',
        ownerId: c.owner_id,
        ownerName: userMap.get(c.owner_id)?.full_name || 'Item Holder',
        claimantId: c.claimant_id,
        claimantName: userMap.get(c.claimant_id)?.full_name || 'Claimant',
        status: c.status,
        message: c.message || '',
        aiAssessment: c.ai_assessment || null,
        reviewerNote: c.reviewer_note || '',
        createdAt: c.created_at,
      }
    }),
    recoveries: recoveriesList.map((r) => {
      const itemId = r.item_type === 'lost' ? r.lost_item_id : r.found_item_id
      return {
        id: r.id,
        claimId: r.claim_id,
        itemId,
        itemType: r.item_type,
        itemTitle: itemTitleMap.get(itemId) || 'Recovered Item',
        ownerName: userMap.get(r.owner_id)?.full_name || 'Owner',
        claimantName: userMap.get(r.claimant_id)?.full_name || 'Claimant',
        handoverNotes: r.handover_notes || '',
        recoveredAt: r.recovered_at,
      }
    }),
    activityLogs: (logs || []).map((log) => ({
      ...log,
      adminName: userMap.get(log.admin_id)?.full_name || 'Administrator',
    })),
  }
}

export async function updateUserRole(targetUserId, role, adminUser) {
  const supabase = requireSupabase()
  if (!['student', 'admin'].includes(role)) {
    throw new HttpError(400, 'Role must be "student" or "admin".')
  }
  if (targetUserId === adminUser.id && role !== 'admin') {
    throw new HttpError(400, 'Administrators cannot remove their own admin privileges.')
  }

  const { data: updated, error } = await supabase
    .from('profiles')
    .update({ role })
    .eq('id', targetUserId)
    .select('id, email, full_name, role, created_at')
    .maybeSingle()

  if (error) {
    throw new HttpError(500, `Failed to update user role: ${error.message}`)
  }
  if (!updated) {
    throw new HttpError(404, 'User profile not found.')
  }

  await supabase.from('admin_activity_logs').insert({
    admin_id: adminUser.id,
    action: `role_${role}`,
    target_table: 'profiles',
    target_id: targetUserId,
    details: { email: updated.email, role },
  })

  return {
    id: updated.id,
    name: updated.full_name,
    email: updated.email,
    role: updated.role,
    createdAt: updated.created_at,
  }
}
