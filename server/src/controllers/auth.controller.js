import { getSupabaseAdmin } from '../config/supabase.js'
import { HttpError, asyncHandler } from '../middleware/error.middleware.js'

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

  // Note: role is intentionally never accepted from client payloads
  const { data, error } = await supabase
    .from('profiles')
    .update({ full_name: fullName })
    .eq('id', req.user.id)
    .select('id, email, full_name, avatar_url, role')
    .single()

  if (error) {
    throw new HttpError(500, `Failed to update profile: ${error.message}`)
  }

  res.status(200).json({
    profile: {
      id: data.id,
      uid: data.id,
      email: data.email,
      name: data.full_name,
      avatarUrl: data.avatar_url || '',
      role: data.role,
    },
  })
})
