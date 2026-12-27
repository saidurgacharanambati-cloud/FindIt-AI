import { getSupabaseAdmin } from '../config/supabase.js'
import { HttpError, asyncHandler } from '../middleware/error.middleware.js'

const DEFAULT_NOTIFICATION_PREFS = {
  aiMatches: true,
  claimUpdates: true,
  recoveryUpdates: true,
}

const ALLOWED_PREFERENCE_KEYS = new Set([
  'aiMatches',
  'claimUpdates',
  'recoveryUpdates',
])

function isMissingColumnError(error) {
  if (!error) return false
  return (
    error.code === '42703' ||
    error.code === 'PGRST204' ||
    /column .* does not exist|Could not find the '.*' column/i.test(error.message || '')
  )
}

export function validateNotificationPreferences(raw, basePrefs = DEFAULT_NOTIFICATION_PREFS) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new HttpError(400, 'notificationPreferences must be a JSON object.')
  }

  const nextPrefs = {
    aiMatches:
      typeof basePrefs?.aiMatches === 'boolean' ? basePrefs.aiMatches : true,
    claimUpdates:
      typeof basePrefs?.claimUpdates === 'boolean' ? basePrefs.claimUpdates : true,
    recoveryUpdates:
      typeof basePrefs?.recoveryUpdates === 'boolean'
        ? basePrefs.recoveryUpdates
        : true,
  }

  for (const [key, value] of Object.entries(raw)) {
    if (!ALLOWED_PREFERENCE_KEYS.has(key)) {
      throw new HttpError(400, `Unsupported notification preference key: ${key}.`)
    }
    if (typeof value !== 'boolean') {
      throw new HttpError(
        400,
        `Notification preference "${key}" must be a boolean value.`,
      )
    }
    nextPrefs[key] = value
  }

  return nextPrefs
}

export const getCurrentProfile = asyncHandler(async (req, res) => {
  res.status(200).json({ profile: req.user })
})

export const updateCurrentProfile = asyncHandler(async (req, res) => {
  const supabase = getSupabaseAdmin()
  if (!supabase) {
    throw new HttpError(503, 'Supabase is not configured on the server.')
  }

  const fullName = String(req.body?.fullName || '').trim().slice(0, 100)
  if (!fullName) {
    throw new HttpError(400, 'fullName is required.')
  }

  // Note: role, id, and email are intentionally never accepted from client payloads
  const extendedUpdates = {
    full_name: fullName,
  }
  if (req.body?.collegeName !== undefined) {
    extendedUpdates.college_name = String(req.body.collegeName || '').trim().slice(0, 120)
  }
  if (req.body?.department !== undefined) {
    extendedUpdates.department = String(req.body.department || '').trim().slice(0, 120)
  }
  if (req.body?.yearOfStudy !== undefined) {
    extendedUpdates.year_of_study = String(req.body.yearOfStudy || '').trim().slice(0, 60)
  }
  if (req.body?.notificationPreferences !== undefined) {
    extendedUpdates.notification_preferences = validateNotificationPreferences(
      req.body.notificationPreferences,
      req.user.notificationPreferences,
    )
  }

  let { data, error } = await supabase
    .from('profiles')
    .update(extendedUpdates)
    .eq('id', req.user.id)
    .select('*')
    .single()

  let schemaMigrationPending = false
  if (error && isMissingColumnError(error)) {
    schemaMigrationPending = true
    const fallbackRes = await supabase
      .from('profiles')
      .update({ full_name: fullName })
      .eq('id', req.user.id)
      .select('id, email, full_name, avatar_url, role, created_at')
      .single()
    data = fallbackRes.data
    error = fallbackRes.error
  }

  if (error) {
    throw new HttpError(500, `Failed to update profile: ${error.message}`)
  }

  res.status(200).json({
    schemaMigrationPending,
    profile: {
      id: data.id,
      uid: data.id,
      email: data.email,
      name: data.full_name,
      avatarUrl: data.avatar_url || '',
      role: data.role,
      collegeName: data.college_name || '',
      department: data.department || '',
      yearOfStudy: data.year_of_study || '',
      notificationPreferences:
        data.notification_preferences || DEFAULT_NOTIFICATION_PREFS,
      createdAt: data.created_at || req.user.createdAt || null,
    },
  })
})
