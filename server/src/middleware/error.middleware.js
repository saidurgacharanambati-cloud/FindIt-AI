export class HttpError extends Error {
  constructor(statusCode, message) {
    super(message)
    this.statusCode = statusCode
  }
}

export function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next)
  }
}

export function normalizeUpstreamError(err) {
  if (err instanceof HttpError) {
    return { statusCode: err.statusCode, message: err.message }
  }
  if (err?.name === 'MulterError') {
    return { statusCode: 400, message: err.message || 'Invalid file upload.' }
  }

  const rawStatus = Number(err?.statusCode || err?.status)
  if (rawStatus === 429) {
    return {
      statusCode: 429,
      message: 'Gemini AI quota or rate limit reached. Please wait and try again.',
    }
  }
  if (rawStatus === 503) {
    return {
      statusCode: 503,
      message: 'Gemini AI service is temporarily experiencing high demand. Please retry shortly.',
    }
  }

  const statusCode = Number.isInteger(rawStatus) && rawStatus >= 400 && rawStatus < 600
    ? rawStatus
    : 500
  const message = statusCode >= 500
    ? 'Internal Server Error'
    : err?.message || 'Request failed.'

  return { statusCode, message }
}

export function errorHandler(err, _req, res, _next) {
  const { statusCode, message } = normalizeUpstreamError(err)

  if (statusCode === 500) {
    console.error('[Server Error]', err)
  }

  res.status(statusCode).json({ error: message })
}
