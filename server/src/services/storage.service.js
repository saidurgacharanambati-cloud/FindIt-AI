import crypto from 'node:crypto'
import { getAdminBucket } from '../config/firebaseAdmin.js'

/**
 * Uploads an image buffer to Firebase Storage and returns a download URL.
 * Returns null if Firebase Storage bucket is not configured.
 */
export async function uploadItemImageToStorage(file, itemId) {
  if (!file) return null

  const bucket = getAdminBucket()
  if (!bucket) {
    return null
  }

  const safeExtension = (file.originalname?.split('.').pop() || 'jpg').replace(/[^a-zA-Z0-9]/g, '')
  const filePath = `items/${itemId}/${Date.now()}.${safeExtension}`
  const downloadToken = crypto.randomUUID()

  const storageFile = bucket.file(filePath)
  await storageFile.save(file.buffer, {
    metadata: {
      contentType: file.mimetype,
      metadata: {
        firebaseStorageDownloadTokens: downloadToken,
      },
    },
  })

  const encodedPath = encodeURIComponent(filePath)
  const imageUrl = `https://firebasestorage.googleapis.com/v0/b/${bucket.name}/o/${encodedPath}?alt=media&token=${downloadToken}`

  return { imageUrl, storagePath: filePath }
}
