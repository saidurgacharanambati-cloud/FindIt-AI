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

function mapNotificationRow(row) {
  return {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    body: row.body,
    type: row.type,
    itemId: row.item_id,
    itemType: row.item_type,
    claimId: row.claim_id,
    read: row.read,
    createdAt: row.created_at,
  }
}

/**
 * Persists an in-app notification in PostgreSQL; Supabase Realtime broadcasts inserts
 * to subscribed clients automatically.
 */
export async function createNotification({
  userId,
  title,
  body,
  type = 'info',
  itemId = null,
  itemType = null,
  claimId = null,
}) {
  const supabase = getSupabaseAdmin()
  if (!supabase || !userId) return null

  const { data, error } = await supabase
    .from('notifications')
    .insert({
      user_id: userId,
      title,
      body,
      type,
      item_id: itemId,
      item_type: itemType,
      claim_id: claimId,
      read: false,
    })
    .select()
    .single()

  if (error) {
    console.warn('Notification insert skipped:', error.message)
    return null
  }

  return mapNotificationRow(data)
}

export async function listUserNotifications(userId) {
  const supabase = requireSupabase()
  const { data, error } = await supabase
    .from('notifications')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(50)

  if (error) {
    throw new HttpError(500, `Failed to load notifications: ${error.message}`)
  }

  return (data || []).map(mapNotificationRow)
}

export async function markNotificationRead(userId, notificationId) {
  const supabase = requireSupabase()
  const { data: existing, error: findError } = await supabase
    .from('notifications')
    .select('id, user_id')
    .eq('id', notificationId)
    .maybeSingle()

  if (findError) {
    throw new HttpError(500, findError.message)
  }
  if (!existing) {
    throw new HttpError(404, 'Notification not found.')
  }
  if (existing.user_id !== userId) {
    throw new HttpError(403, 'Not authorized to update this notification.')
  }

  const { error: updateError } = await supabase
    .from('notifications')
    .update({ read: true })
    .eq('id', notificationId)

  if (updateError) {
    throw new HttpError(500, updateError.message)
  }

  return { id: notificationId, read: true }
}

export async function markAllNotificationsRead(userId) {
  const supabase = requireSupabase()
  const { error } = await supabase
    .from('notifications')
    .update({ read: true })
    .eq('user_id', userId)
    .eq('read', false)

  if (error) {
    throw new HttpError(500, `Failed to mark notifications read: ${error.message}`)
  }

  return { updatedAll: true }
}
