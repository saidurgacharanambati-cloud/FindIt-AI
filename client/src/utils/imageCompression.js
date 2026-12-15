/**
 * Compresses and downscales oversized image files in the browser using HTML5 Canvas
 * before upload to reduce Supabase Storage usage while keeping Gemini Vision clarity.
 */
export async function compressImageFile(
  file,
  { maxDimension = 1280, quality = 0.82 } = {},
) {
  if (!file || typeof document === 'undefined' || file.type === 'image/gif') {
    return file
  }

  return new Promise((resolve) => {
    const img = new Image()
    const objectUrl = URL.createObjectURL(file)

    img.onload = () => {
      URL.revokeObjectURL(objectUrl)
      const { width, height } = img
      const scale = Math.min(1, maxDimension / Math.max(width, height))
      const targetWidth = Math.max(1, Math.round(width * scale))
      const targetHeight = Math.max(1, Math.round(height * scale))

      const canvas = document.createElement('canvas')
      canvas.width = targetWidth
      canvas.height = targetHeight
      const ctx = canvas.getContext('2d')
      if (!ctx) {
        resolve(file)
        return
      }

      ctx.drawImage(img, 0, 0, targetWidth, targetHeight)
      const outputType = file.type === 'image/png' ? 'image/webp' : 'image/jpeg'

      canvas.toBlob(
        (blob) => {
          if (!blob || blob.size >= file.size) {
            resolve(file)
            return
          }
          const ext = outputType === 'image/webp' ? 'webp' : 'jpg'
          const baseName = file.name.replace(/\.[^.]+$/, '')
          resolve(
            new File([blob], `${baseName}.${ext}`, {
              type: outputType,
              lastModified: Date.now(),
            }),
          )
        },
        outputType,
        quality,
      )
    }

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl)
      resolve(file)
    }

    img.src = objectUrl
  })
}
