import { getSupabaseAdmin } from '../config/supabase.js'

function extractBearerToken(req) {
  const header = req.headers.authorization || ''
  if (!header.startsWith('Bearer ')) return null
  const token = header.slice('Bearer '.length).trim()
  return token || null
}

async function resolveAuthenticatedUser(supabase, token) {
  const { data, error } = await supabase.auth.getUser(token)
  if (error || !data?.user) {
    return null
  }

  const authUser = data.user
  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', authUser.id)
    .maybeSingle()

  if (profile) {
    return {
      id: profile.id,
      uid: profile.id,
      email: profile.email || authUser.email || '',
      name: profile.full_name || authUser.email?.split('@')[0] || 'Campus User',
      avatarUrl: profile.avatar_url || '',
      role: profile.role === 'admin' ? 'admin' : 'student',
      collegeName: profile.college_name || '',
      department: profile.department || '',
      yearOfStudy: profile.year_of_study || '',
      notificationPreferences: profile.notification_preferences || {
        aiMatches: true,
        claimUpdates: true,
        recoveryUpdates: true,
      },
      createdAt: profile.created_at || authUser.created_at || null,
    }
  }

  const fallbackName =
    authUser.user_metadata?.full_name ||
    authUser.user_metadata?.name ||
    authUser.email?.split('@')[0] ||
    'Campus User'

  // Ensure profile exists with student role only (never self-assigned admin)
  await supabase.from('profiles').upsert(
    {
      id: authUser.id,
      email: authUser.email || '',
      full_name: fallbackName,
      avatar_url: authUser.user_metadata?.avatar_url || '',
      role: 'student',
    },
    { onConflict: 'id', ignoreDuplicates: true },
  )

  return {
    id: authUser.id,
    uid: authUser.id,
    email: authUser.email || '',
    name: fallbackName,
    avatarUrl: authUser.user_metadata?.avatar_url || '',
    role: 'student',
  }
}

/**
 * Enforces Supabase access token verification for protected routes.
 */
export async function requireAuth(req, res, next) {
  const supabase = getSupabaseAdmin()
  if (!supabase) {
    return res.status(503).json({
      error:
        'Supabase is not configured on the server. Add SUPABASE_URL and SUPABASE_SECRET_KEY in server/.env to enable authentication.',
    })
  }

  const token = extractBearerToken(req)
  if (!token) {
    return res.status(401).json({ error: 'Missing Authorization Bearer token.' })
  }

  try {
    const resolvedUser = await resolveAuthenticatedUser(supabase, token)
    if (!resolvedUser) {
      return res.status(401).json({ error: 'Invalid or expired authentication token.' })
    }
    req.user = resolvedUser
    return next()
  } catch {
    return res.status(401).json({ error: 'Invalid or expired authentication token.' })
  }
}

/**
 * Attaches user info when a valid Supabase token is present, without failing anonymous requests.
 */
export async function optionalAuth(req, _res, next) {
  const supabase = getSupabaseAdmin()
  const token = extractBearerToken(req)

  if (!supabase || !token) {
    req.user = null
    return next()
  }

  try {
    req.user = await resolveAuthenticatedUser(supabase, token)
  } catch {
    req.user = null
  }

  return next()
}

/**
 * Restricts route access to verified administrator profiles.
 */
export function requireAdmin(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: 'Authentication required.' })
  }
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Administrator privileges required.' })
  }
  return next()
}
