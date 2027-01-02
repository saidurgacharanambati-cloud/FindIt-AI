import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { after, before, describe, it } from 'node:test'
import app, { buildAllowedOrigins } from '../src/app.js'
import adminRouter from '../src/routes/admin.routes.js'
import itemsRouter from '../src/routes/items.routes.js'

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

  it('omits removed legacy campus-setup routes from item and admin routers', () => {
    const itemPaths = itemsRouter.stack.filter((l) => l.route).map((l) => l.route.path)
    const adminPaths = adminRouter.stack.filter((l) => l.route).map((l) => l.route.path)
    assert.equal(itemPaths.includes('/locations'), false)
    assert.equal(adminPaths.includes('/locations'), false)
    assert.equal(adminPaths.includes('/locations/:id'), false)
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
  })

  it('returns 404 JSON for unknown routes', async () => {
    const res = await fetch(`${baseUrl}/api/non-existent-endpoint`)
    assert.equal(res.status, 404)
    const body = await res.json()
    assert.equal(body.error, 'Not Found')
  })

  it('supports single-project Vercel root api/index.js, CORS origins, and non-overlapping SPA/API rewrites', async () => {
    const { default: rootServerlessApp } = await import('../../api/index.js')
    assert.equal(typeof rootServerlessApp, 'function')

    const allowed = buildAllowedOrigins({
      CLIENT_URL: 'http://localhost:5173, https://findit-campus.vercel.app',
      VERCEL_URL: 'findit-campus-preview.vercel.app',
      VERCEL_PROJECT_PRODUCTION_URL: 'findit-campus.vercel.app',
    })
    assert.ok(allowed.has('http://localhost:5173'))
    assert.ok(allowed.has('https://findit-campus.vercel.app'))
    assert.ok(allowed.has('https://findit-campus-preview.vercel.app'))

    const vercelConfigPath = path.resolve(process.cwd(), '../vercel.json')
    const vercelConfig = JSON.parse(fs.readFileSync(vercelConfigPath, 'utf8'))
    assert.equal(vercelConfig.outputDirectory, 'client/dist')
    assert.ok(
      vercelConfig.rewrites.some(
        (r) => r.source === '/api/(.*)' && r.destination === '/api/index.js',
      ),
    )
    const spaFallback = vercelConfig.rewrites.find((r) => r.destination === '/index.html')
    assert.ok(spaFallback)
    assert.match(spaFallback.source, /\(\?!.*api/)
    const spaPathRegex = new RegExp(`^${spaFallback.source.replace(/^\//, '')}$`)
    for (const publicRoute of ['about', 'features', 'how-it-works', 'faq', 'privacy', 'terms']) {
      assert.equal(spaPathRegex.test(publicRoute), true)
    }
    assert.equal(spaPathRegex.test('api/health'), false)
  })
})
