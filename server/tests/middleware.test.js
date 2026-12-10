import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { HttpError, errorHandler } from '../src/middleware/error.middleware.js'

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
})
