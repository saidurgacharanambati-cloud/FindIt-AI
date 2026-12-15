import { createClient } from '@supabase/supabase-js'

export const ITEM_IMAGES_BUCKET = 'item-images'

let cachedAdminClient = null

function getSupabaseCredentials() {
  const url = process.env.SUPABASE_URL?.trim() || ''
  const secretKey =
    process.env.SUPABASE_SECRET_KEY?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    ''

  const hasValidUrl = Boolean(url && !url.startsWith('your_'))
  const hasValidSecret = Boolean(secretKey && !secretKey.startsWith('your_'))

  if (!hasValidUrl || !hasValidSecret) {
    return null
  }

  return { url, secretKey }
}

export function isSupabaseConfigured() {
  return getSupabaseCredentials() !== null
}

/**
 * Returns a singleton Supabase server-side client using the secret key.
 * Never expose this client or SUPABASE_SECRET_KEY to frontend code.
 */
export function getSupabaseAdmin() {
  const creds = getSupabaseCredentials()
  if (!creds) {
    return null
  }

  if (!cachedAdminClient) {
    cachedAdminClient = createClient(creds.url, creds.secretKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    })
  }

  return cachedAdminClient
}
