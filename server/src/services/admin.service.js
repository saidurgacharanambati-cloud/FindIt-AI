import { getSupabaseAdmin } from '../config/supabase.js'
import { HttpError } from '../middleware/error.middleware.js'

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
    { count: lostCount },
    { count: foundCount },
    { count: pendingClaimsCount },
    { count: recoveryCount },
    { data: logs },
  ] = await Promise.all([
    supabase.from('profiles').select('id', { count: 'exact', head: true }),
    supabase.from('lost_items').select('id', { count: 'exact', head: true }),
    supabase.from('found_items').select('id', { count: 'exact', head: true }),
    supabase
      .from('ownership_claims')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'pending'),
    supabase.from('recovery_records').select('id', { count: 'exact', head: true }),
    supabase
      .from('admin_activity_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(25),
  ])

  return {
    metrics: {
      users: usersCount || 0,
      lostItems: lostCount || 0,
      foundItems: foundCount || 0,
      pendingClaims: pendingClaimsCount || 0,
      recoveries: recoveryCount || 0,
    },
    activityLogs: logs || [],
  }
}
