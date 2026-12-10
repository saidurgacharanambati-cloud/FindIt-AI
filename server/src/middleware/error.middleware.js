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

export function errorHandler(err, _req, res, _next) {
  const statusCode = err.statusCode || (err.name === 'MulterError' ? 400 : 500)
  const message = err.message || 'Internal Server Error'

  if (statusCode === 500) {
    console.error('[Server Error]', err)
  }

  res.status(statusCode).json({ error: message })
}
