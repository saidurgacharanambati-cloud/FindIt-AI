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

  it('GET /api/health returns ok and Supabase/Gemini integration flags', async () => {
    const res = await fetch(`${baseUrl}/api/health`)
    assert.equal(res.status, 200)
    const body = await res.json()
    assert.equal(body.status, 'ok')
    assert.equal(body.service, 'findit-ai-server')
    assert.equal(typeof body.integrations.supabase, 'boolean')
    assert.equal(typeof body.integrations.gemini, 'boolean')
    assert.ok(body.timestamp)
  })

  it('GET /api/items/stats returns zeroed stats when Supabase is unconfigured', async () => {
    const res = await fetch(`${baseUrl}/api/items/stats`)
    assert.equal(res.status, 200)
    const body = await res.json()
    assert.equal(body.stats.configured, false)
    assert.equal(body.stats.total, 0)
    assert.equal(body.stats.lostOpen, 0)
    assert.equal(body.stats.foundOpen, 0)
    assert.equal(body.stats.resolved, 0)
  })

  it('GET /api/items/locations returns campus zones fallback when Supabase is unconfigured', async () => {
    const res = await fetch(`${baseUrl}/api/items/locations`)
    assert.equal(res.status, 200)
    const body = await res.json()
    assert.equal(body.configured, false)
    assert.ok(Array.isArray(body.locations))
    assert.ok(body.locations.length >= 8)
  })

  it('returns 503 on Supabase-backed routes when env credentials are not set', async () => {
    const [
      itemsRes,
      aiRes,
      aiMatchesRes,
      matchRes,
      verifyRes,
      claimsRes,
      notifRes,
      notifAllRes,
      authMeRes,
      adminRes,
      adminRoleRes,
      adminLocRes,
    ] = await Promise.all([
      fetch(`${baseUrl}/api/items`),
      fetch(`${baseUrl}/api/ai/analyze`, { method: 'POST' }),
      fetch(`${baseUrl}/api/ai/matches`),
      fetch(`${baseUrl}/api/ai/match/sample-item-id`, { method: 'POST' }),
      fetch(`${baseUrl}/api/ai/verify-claim/sample-id`, { method: 'POST' }),
      fetch(`${baseUrl}/api/claims`),
      fetch(`${baseUrl}/api/notifications`),
      fetch(`${baseUrl}/api/notifications/read-all`, { method: 'PATCH' }),
      fetch(`${baseUrl}/api/auth/me`),
      fetch(`${baseUrl}/api/admin/overview`),
      fetch(`${baseUrl}/api/admin/users/user-1/role`, { method: 'PATCH' }),
      fetch(`${baseUrl}/api/admin/locations`, { method: 'POST' }),
    ])

    assert.equal(itemsRes.status, 503)
    assert.equal(aiRes.status, 503)
    assert.equal(aiMatchesRes.status, 503)
    assert.equal(matchRes.status, 503)
    assert.equal(verifyRes.status, 503)
    assert.equal(claimsRes.status, 503)
    assert.equal(notifRes.status, 503)
    assert.equal(notifAllRes.status, 503)
    assert.equal(authMeRes.status, 503)
    assert.equal(adminRes.status, 503)
    assert.equal(adminRoleRes.status, 503)
    assert.equal(adminLocRes.status, 503)
  })

  it('returns 404 JSON for unknown routes', async () => {
    const res = await fetch(`${baseUrl}/api/non-existent-endpoint`)
    assert.equal(res.status, 404)
    const body = await res.json()
    assert.equal(body.error, 'Not Found')
  })
})
