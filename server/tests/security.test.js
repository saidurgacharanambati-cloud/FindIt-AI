import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { describe, it } from 'node:test'
import { assertCanMatchItem } from '../src/controllers/ai.controller.js'
import { requireAdmin } from '../src/middleware/auth.middleware.js'
import {
  createDuplicateCooldown,
  createRateLimiter,
} from '../src/middleware/rateLimit.middleware.js'
import { canViewerSeeReporterEmail } from '../src/services/items.service.js'
import {
  assertStoragePathAccess,
  normalizeAndValidateStoragePath,
} from '../src/services/storage.service.js'

function createMockSupabaseForImageRecord(record) {
  return {
    from(table) {
      assert.equal(table, 'item_images')
      return {
        select() {
          return this
        },
        eq() {
          return this
        },
        async maybeSingle() {
          return { data: record, error: null }
        },
      }
    },
  }
}

function createMockRes() {
  const res = { statusCode: 200, headers: {}, body: null }
  return {
    res,
    set(key, val) {
      res.headers[key] = val
    },
    status(code) {
      res.statusCode = code
      return this
    },
    json(payload) {
      res.body = payload
      return this
    },
  }
}

describe('Security & Authorization Regressions', () => {
  it('rejects malformed or path-traversal storagePath inputs', () => {
    const invalidPaths = [
      '',
      '../etc/passwd',
      'user-1/lost/item-1/../../user-2/file.jpg',
      '/user-1/lost/item-1/file.jpg',
      'user-1\\lost\\item-1\\file.jpg',
      'https://evil.example.com/file.jpg',
      'user-1/other/item-1/file.jpg',
    ]

    for (const badPath of invalidPaths) {
      assert.throws(
        () => normalizeAndValidateStoragePath(badPath),
        (err) => err.statusCode === 400,
      )
    }
  })

  it('rejects storagePath owned by another student even before storage download', async () => {
    const mockDb = createMockSupabaseForImageRecord({
      id: 'img-1',
      uploader_id: 'student-b',
      storage_path: 'student-b/found/item-2/photo.jpg',
    })

    await assert.rejects(
      () =>
        assertStoragePathAccess(
          'student-b/found/item-2/photo.jpg',
          { id: 'student-a', role: 'student' },
          mockDb,
        ),
      (err) => err.statusCode === 403,
    )
  })

  it('rejects spoofed prefix path if item_images record belongs to another user or is missing', async () => {
    const spoofedDb = createMockSupabaseForImageRecord({
      id: 'img-2',
      uploader_id: 'student-b',
      storage_path: 'student-a/lost/item-1/photo.jpg',
    })

    await assert.rejects(
      () =>
        assertStoragePathAccess(
          'student-a/lost/item-1/photo.jpg',
          { id: 'student-a', role: 'student' },
          spoofedDb,
        ),
      (err) => err.statusCode === 403,
    )

    const missingDb = createMockSupabaseForImageRecord(null)
    await assert.rejects(
      () =>
        assertStoragePathAccess(
          'student-a/lost/item-1/photo.jpg',
          { id: 'student-a', role: 'student' },
          missingDb,
        ),
      (err) => err.statusCode === 403,
    )
  })

  it('allows storagePath access for the verified uploader or an administrator', async () => {
    const validPath = 'student-a/lost/item-1/photo.jpg'
    const mockDb = createMockSupabaseForImageRecord({
      id: 'img-3',
      uploader_id: 'student-a',
      storage_path: validPath,
    })

    const ownerResult = await assertStoragePathAccess(
      validPath,
      { id: 'student-a', role: 'student' },
      mockDb,
    )
    assert.equal(ownerResult, validPath)

    const adminResult = await assertStoragePathAccess(
      validPath,
      { id: 'admin-1', role: 'admin' },
      mockDb,
    )
    assert.equal(adminResult, validPath)
  })

  it('blocks unauthenticated and non-owner AI matching triggers', () => {
    const item = { id: 'item-1', reporterId: 'student-a' }

    assert.throws(
      () => assertCanMatchItem(item, null),
      (err) => err.statusCode === 401,
    )
    assert.throws(
      () => assertCanMatchItem(item, { id: 'student-b', role: 'student' }),
      (err) => err.statusCode === 403,
    )

    assert.doesNotThrow(() =>
      assertCanMatchItem(item, { id: 'student-a', role: 'student' }),
    )
    assert.doesNotThrow(() =>
      assertCanMatchItem(item, { id: 'admin-1', role: 'admin' }),
    )
  })

  it('enforces AI rate limit and per-item duplicate cooldown', () => {
    const limiter = createRateLimiter({ windowMs: 60_000, maxRequests: 2 })
    const req = { user: { id: 'student-a' }, params: { itemId: 'item-1' } }

    let nextCalls = 0
    limiter(req, createMockRes(), () => {
      nextCalls += 1
    })
    limiter(req, createMockRes(), () => {
      nextCalls += 1
    })
    const thirdRes = createMockRes()
    limiter(req, thirdRes, () => {
      nextCalls += 1
    })

    assert.equal(nextCalls, 2)
    assert.equal(thirdRes.res.statusCode, 429)
    assert.ok(thirdRes.res.headers['Retry-After'])

    const cooldown = createDuplicateCooldown({ cooldownMs: 15_000 })
    let cooldownNext = 0
    cooldown(req, createMockRes(), () => {
      cooldownNext += 1
    })
    const dupRes = createMockRes()
    cooldown(req, dupRes, () => {
      cooldownNext += 1
    })

    assert.equal(cooldownNext, 1)
    assert.equal(dupRes.res.statusCode, 429)
  })

  it('restricts reporterEmail to reporter or admin and enforces requireAdmin', () => {
    assert.equal(canViewerSeeReporterEmail(null, 'student-a'), false)
    assert.equal(
      canViewerSeeReporterEmail({ id: 'student-b', role: 'student' }, 'student-a'),
      false,
    )
    assert.equal(
      canViewerSeeReporterEmail({ id: 'student-a', role: 'student' }, 'student-a'),
      true,
    )
    assert.equal(
      canViewerSeeReporterEmail({ id: 'admin-1', role: 'admin' }, 'student-a'),
      true,
    )

    const studentRes = createMockRes()
    requireAdmin({ user: { id: 'student-a', role: 'student' } }, studentRes, () => {
      assert.fail('Should not allow student onto admin route')
    })
    assert.equal(studentRes.res.statusCode, 403)
  })

  it('verifies explicit least-privilege SQL grants migration protects private columns', () => {
    const grantSqlPath = path.resolve(
      process.cwd(),
      '../supabase/migrations/202612150005_explicit_grants.sql',
    )
    const rawSql = fs.readFileSync(grantSqlPath, 'utf8')
    const sqlWithoutComments = rawSql.replace(/--.*$/gm, '')
    const statements = sqlWithoutComments
      .split(';')
      .map((s) => s.trim())
      .filter(Boolean)

    assert.match(sqlWithoutComments, /grant usage on schema public to anon, authenticated, service_role/i)
    assert.match(sqlWithoutComments, /revoke all on all tables in schema public from public, anon, authenticated/i)
    assert.match(sqlWithoutComments, /grant execute on function public\.get_public_verification_question/i)
    assert.doesNotMatch(sqlWithoutComments, /grant all on table/i)
    assert.match(
      sqlWithoutComments,
      /grant update \(full_name, avatar_url\)\s+on table public\.profiles to authenticated/i,
    )

    const selectGrantsToClient = statements.filter((stmt) =>
      /^\s*grant\s+select\b/i.test(stmt) && /\bto\s+(anon|authenticated)\b/i.test(stmt),
    )
    assert.ok(selectGrantsToClient.length > 0)
    for (const stmt of selectGrantsToClient) {
      assert.doesNotMatch(stmt, /expected_answer_hint/i)
    }
  })
})
