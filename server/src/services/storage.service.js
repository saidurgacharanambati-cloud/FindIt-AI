import crypto from 'node:crypto'
import path from 'node:path'
import { ITEM_IMAGES_BUCKET, getSupabaseAdmin } from '../config/supabase.js'
import { HttpError } from '../middleware/error.middleware.js'

const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
])
const MAX_IMAGE_BYTES = 5 * 1024 * 1024
const SIGNED_URL_TTL_SECONDS = 60 * 60 * 24 // 24 hours
const SAFE_STORAGE_PATH_RE = /^[a-zA-Z0-9_-]+\/(lost|found)\/[a-zA-Z0-9_-]+\/[a-zA-Z0-9._-]+$/

function requireSupabase() {
  const supabase = getSupabaseAdmin()
  if (!supabase) {
    throw new HttpError(
      503,
      'Supabase Storage is not configured on the server. Add SUPABASE_URL and SUPABASE_SECRET_KEY in server/.env.',
    )
  }
  return supabase
}

/**
 * Normalizes and validates a Supabase Storage object path, rejecting path traversal,
 * leading slashes, backslashes, URLs, and unexpected path layouts.
 */
export function normalizeAndValidateStoragePath(rawPath) {
  if (typeof rawPath !== 'string') {
    throw new HttpError(400, 'storagePath must be a string.')
  }

  const trimmed = rawPath.trim()
  if (
    !trimmed ||
    trimmed.includes('\0') ||
    trimmed.includes('\\') ||
    trimmed.includes('..') ||
    trimmed.includes('://') ||
    trimmed.startsWith('/')
  ) {
    throw new HttpError(400, 'Invalid storagePath.')
  }

  const normalized = path.posix.normalize(trimmed)
  if (normalized.startsWith('..') || normalized.startsWith('/') || !SAFE_STORAGE_PATH_RE.test(normalized)) {
    throw new HttpError(400, 'Invalid storagePath format.')
  }

  return normalized
}

/**
 * Verifies against item_images ownership (and user prefix for non-admins) that the
 * caller is authorized to access the given private storagePath before downloading.
 */
export async function assertStoragePathAccess(rawPath, user, supabaseClient = null) {
  if (!user?.id) {
    throw new HttpError(401, 'Authentication required.')
  }

  const normalizedPath = normalizeAndValidateStoragePath(rawPath)
  const supabase = supabaseClient || requireSupabase()

  if (user.role !== 'admin' && !normalizedPath.startsWith(`${user.id}/`)) {
    throw new HttpError(403, 'Not authorized to access another user\'s private image.')
  }

  const { data: record, error } = await supabase
    .from('item_images')
    .select('id, uploader_id, storage_path')
    .eq('storage_path', normalizedPath)
    .maybeSingle()

  if (error) {
    throw new HttpError(500, `Failed to verify image ownership: ${error.message}`)
  }

  if (!record || (record.uploader_id !== user.id && user.role !== 'admin')) {
    throw new HttpError(403, 'Not authorized to access this image.')
  }

  return normalizedPath
}

/**
 * Validates and uploads an item image buffer to the private Supabase Storage bucket,
 * persists metadata in item_images, and returns a signed URL.
 */
export async function uploadItemImageToStorage({ file, userId, itemType, itemId }) {
  if (!file) return null

  if (!ALLOWED_IMAGE_TYPES.has(file.mimetype)) {
    throw new HttpError(400, 'Only JPEG, PNG, WebP, or GIF images are allowed.')
  }
  if (file.size <= 0 || file.size > MAX_IMAGE_BYTES) {
    throw new HttpError(400, 'Image size must be between 1 byte and 5 MB.')
  }

  const supabase = requireSupabase()
  const safeExt =
    (file.originalname?.split('.').pop() || 'jpg')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '') || 'jpg'
  const storagePath = `${userId}/${itemType}/${itemId}/${Date.now()}-${crypto.randomUUID()}.${safeExt}`

  const { error: uploadError } = await supabase.storage
    .from(ITEM_IMAGES_BUCKET)
    .upload(storagePath, file.buffer, {
      contentType: file.mimetype,
      upsert: false,
    })

  if (uploadError) {
    throw new HttpError(502, `Failed to upload image to Supabase Storage: ${uploadError.message}`)
  }

  const rowPayload = {
    item_type: itemType,
    lost_item_id: itemType === 'lost' ? itemId : null,
    found_item_id: itemType === 'found' ? itemId : null,
    uploader_id: userId,
    bucket_name: ITEM_IMAGES_BUCKET,
    storage_path: storagePath,
    mime_type: file.mimetype,
    file_size_bytes: file.size,
    is_primary: true,
  }

  const { data: imageRecord, error: insertError } = await supabase
    .from('item_images')
    .insert(rowPayload)
    .select()
    .single()

  if (insertError) {
    await supabase.storage.from(ITEM_IMAGES_BUCKET).remove([storagePath])
    throw new HttpError(500, `Failed to record image metadata: ${insertError.message}`)
  }

  const imageUrl = await createSignedImageUrl(storagePath)
  return {
    id: imageRecord.id,
    storagePath,
    imageUrl,
  }
}

/**
 * Creates a short-lived signed URL for an object in the private item-images bucket.
 */
export async function createSignedImageUrl(storagePath) {
  if (!storagePath) return ''
  const supabase = getSupabaseAdmin()
  if (!supabase) return ''

  const { data, error } = await supabase.storage
    .from(ITEM_IMAGES_BUCKET)
    .createSignedUrl(storagePath, SIGNED_URL_TTL_SECONDS)

  if (error || !data?.signedUrl) {
    return ''
  }
  return data.signedUrl
}

/**
 * Downloads an image buffer from private Supabase Storage for Gemini AI analysis
 * after enforcing storagePath validation and ownership authorization.
 */
export async function downloadImageFromStorage(storagePath, user) {
  const supabase = requireSupabase()
  const authorizedPath = await assertStoragePathAccess(storagePath, user, supabase)

  const { data, error } = await supabase.storage
    .from(ITEM_IMAGES_BUCKET)
    .download(authorizedPath)

  if (error || !data) {
    throw new HttpError(404, 'Stored item image could not be retrieved for analysis.')
  }

  const arrayBuffer = await data.arrayBuffer()
  return {
    buffer: Buffer.from(arrayBuffer),
    mimeType: data.type || 'image/jpeg',
  }
}

/**
 * Deletes item images from Supabase Storage and item_images with ownership/admin check.
 */
export async function deleteItemImages({ itemType, itemId, requester }) {
  const supabase = requireSupabase()
  const idColumn = itemType === 'lost' ? 'lost_item_id' : 'found_item_id'

  const { data: images, error: fetchError } = await supabase
    .from('item_images')
    .select('id, storage_path, uploader_id')
    .eq('item_type', itemType)
    .eq(idColumn, itemId)

  if (fetchError || !images?.length) {
    return { deletedCount: 0 }
  }

  const unauthorized = images.some(
    (img) => img.uploader_id !== requester.id && requester.role !== 'admin',
  )
  if (unauthorized) {
    throw new HttpError(403, 'Not authorized to delete these item images.')
  }

  const paths = images.map((img) => img.storage_path).filter(Boolean)
  if (paths.length > 0) {
    await supabase.storage.from(ITEM_IMAGES_BUCKET).remove(paths)
  }

  await supabase.from('item_images').delete().eq('item_type', itemType).eq(idColumn, itemId)
  return { deletedCount: paths.length }
}
