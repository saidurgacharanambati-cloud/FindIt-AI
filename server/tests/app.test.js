import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'
import app from '../src/app.js'

let server
let baseUrl

before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const address = server.address()
      baseUrl = `http://127.0.0.1:${address.port}`
      resolve()
    })
  })
})

after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve))
  }
})

describe('Express REST API', () => {
  it('GET / returns API running metadata', async () => {
    const res = await fetch(`${baseUrl}/`)
    assert.equal(res.status, 200)
    const body = await res.json()
    assert.equal(body.name, 'FindIt AI API')
    assert.equal(body.status, 'running')
  })

  it('GET /api/health returns ok and integration flags', async () => {
    const res = await fetch(`${baseUrl}/api/health`)
    assert.equal(res.status, 200)
    const body = await res.json()
    assert.equal(body.status, 'ok')
    assert.equal(body.service, 'findit-ai-server')
    assert.equal(typeof body.integrations.firebaseAdmin, 'boolean')
    assert.equal(typeof body.integrations.gemini, 'boolean')
    assert.ok(body.timestamp)
  })

  it('GET /api/items/stats returns zeroed stats when Firestore is unconfigured', async () => {
    const res = await fetch(`${baseUrl}/api/items/stats`)
    assert.equal(res.status, 200)
    const body = await res.json()
    assert.equal(body.stats.configured, false)
    assert.equal(body.stats.total, 0)
    assert.equal(body.stats.lostOpen, 0)
    assert.equal(body.stats.foundOpen, 0)
    assert.equal(body.stats.resolved, 0)
  })

  it('returns 503 on Firestore/Auth-backed routes when env credentials are not set', async () => {
    const [itemsRes, aiRes, verifyRes, claimsRes, notifRes] = await Promise.all([
      fetch(`${baseUrl}/api/items`),
      fetch(`${baseUrl}/api/ai/analyze`, { method: 'POST' }),
      fetch(`${baseUrl}/api/ai/verify-claim/sample-id`, { method: 'POST' }),
      fetch(`${baseUrl}/api/claims`),
      fetch(`${baseUrl}/api/notifications`),
    ])

    assert.equal(itemsRes.status, 503)
    assert.equal(aiRes.status, 503)
    assert.equal(verifyRes.status, 503)
    assert.equal(claimsRes.status, 503)
    assert.equal(notifRes.status, 503)
  })

  it('returns 404 JSON for unknown routes', async () => {
    const res = await fetch(`${baseUrl}/api/non-existent-endpoint`)
    assert.equal(res.status, 404)
    const body = await res.json()
    assert.equal(body.error, 'Not Found')
  })
})
