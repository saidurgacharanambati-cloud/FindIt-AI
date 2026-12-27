import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { HttpError, errorHandler, normalizeUpstreamError } from '../src/middleware/error.middleware.js'

function createMockRes() {
  const result = { statusCode: 200, body: null }
  return {
    result,
    status(code) {
      result.statusCode = code
      return this
    },
    json(payload) {
      result.body = payload
      return this
    },
  }
}

describe('Error Middleware', () => {
  it('formats HttpError with custom status code and message', () => {
    const res = createMockRes()
    errorHandler(new HttpError(403, 'Forbidden action'), {}, res, () => {})
    assert.equal(res.result.statusCode, 403)
    assert.deepEqual(res.result.body, { error: 'Forbidden action' })
  })

  it('maps MulterError to HTTP 400', () => {
    const res = createMockRes()
    const multerErr = new Error('File too large')
    multerErr.name = 'MulterError'
    errorHandler(multerErr, {}, res, () => {})
    assert.equal(res.result.statusCode, 400)
    assert.deepEqual(res.result.body, { error: 'File too large' })
  })

  it('maps Gemini 429 quota and 503 unavailable errors gracefully without leaking raw payloads', () => {
    const quota = normalizeUpstreamError({ status: 429, message: '{"error":{"code":429}}' })
    assert.equal(quota.statusCode, 429)
    assert.match(quota.message, /quota|rate limit/i)

    const busy = normalizeUpstreamError({ status: 503, message: '{"error":{"code":503}}' })
    assert.equal(busy.statusCode, 503)
    assert.match(busy.message, /temporarily/i)
  })
})
