import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { describe, it } from 'node:test'
import { isGeminiConfigured } from '../src/config/gemini.js'
import { assertCanMatchItem } from '../src/controllers/ai.controller.js'
import { validateNotificationPreferences } from '../src/controllers/auth.controller.js'
import { requireAdmin } from '../src/middleware/auth.middleware.js'
import {
  createDuplicateCooldown,
  createRateLimiter,
} from '../src/middleware/rateLimit.middleware.js'
import {
  canUserAccessAiMatch,
  sanitizeMatchCandidate,
} from '../src/services/ai.service.js'
import {
  acquireItemApprovalLock,
  assertCanReviewClaim,
  assertCanSubmitClaim,
} from '../src/services/claims.service.js'
import {
  canViewerSeeReporterEmail,
  parseGeoPair,
  sanitizeItemCoordinatesForViewer,
} from '../src/services/items.service.js'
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
    assert.match(sqlWithoutComments, /revoke all on table[\s\S]*public\.ownership_claims[\s\S]*from public, anon, authenticated/i)
    assert.doesNotMatch(sqlWithoutComments, /all tables in schema public/i)
    assert.doesNotMatch(sqlWithoutComments, /all sequences in schema public/i)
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
      assert.doesNotMatch(stmt, /\bai_assessment\b/i)
    }
  })

  it('rejects empty and placeholder GEMINI_API_KEY values in isGeminiConfigured', () => {
    const prevKey = process.env.GEMINI_API_KEY
    try {
      for (const bad of ['', '   ', 'your_gemini_api_key', 'YOUR_API_KEY', 'placeholder_key']) {
        process.env.GEMINI_API_KEY = bad
        assert.equal(isGeminiConfigured(), false)
      }
      process.env.GEMINI_API_KEY = 'valid-non-placeholder-test-value'
      assert.equal(isGeminiConfigured(), true)
    } finally {
      if (prevKey === undefined) delete process.env.GEMINI_API_KEY
      else process.env.GEMINI_API_KEY = prevKey
    }
  })

  it('restricts ai_matches RLS policy to associated reporters or admin and strips sensitive match fields', () => {
    const rlsSqlPath = path.resolve(
      process.cwd(),
      '../supabase/migrations/202612150002_rls_policies.sql',
    )
    const rlsSql = fs.readFileSync(rlsSqlPath, 'utf8')
    assert.doesNotMatch(rlsSql, /on public\.ai_matches for select\s+using \(auth\.uid\(\) is not null\)/i)
    assert.match(rlsSql, /li\.reporter_id = auth\.uid\(\)/i)
    assert.match(rlsSql, /fi\.reporter_id = auth\.uid\(\)/i)

    assert.equal(
      canUserAccessAiMatch({ lostReporterId: 'u1', foundReporterId: 'u2' }, null),
      false,
    )
    assert.equal(
      canUserAccessAiMatch(
        { lostReporterId: 'u1', foundReporterId: 'u2' },
        { id: 'u3', role: 'student' },
      ),
      false,
    )
    assert.equal(
      canUserAccessAiMatch(
        { lostReporterId: 'u1', foundReporterId: 'u2' },
        { id: 'u1', role: 'student' },
      ),
      true,
    )
    assert.equal(
      canUserAccessAiMatch(
        { lostReporterId: 'u1', foundReporterId: 'u2' },
        { id: 'admin-1', role: 'admin' },
      ),
      true,
    )

    const sanitized = sanitizeMatchCandidate({
      id: 'item-1',
      title: 'Laptop',
      reporterEmail: 'private@edu',
      storagePath: 'u1/lost/item-1/a.jpg',
      expectedAnswerHint: 'secret',
    })
    assert.equal(sanitized.title, 'Laptop')
    assert.equal('reporterEmail' in sanitized, false)
    assert.equal('storagePath' in sanitized, false)
    assert.equal('expectedAnswerHint' in sanitized, false)
  })

  it('enforces claim submission and review authorization rules and blocks invalid transitions', () => {
    assert.throws(
      () =>
        assertCanSubmitClaim(
          { id: 'item-1', reporterId: 'student-a', status: 'open' },
          { id: 'student-a', role: 'student' },
        ),
      (err) => err.statusCode === 400,
    )
    assert.throws(
      () =>
        assertCanSubmitClaim(
          { id: 'item-1', reporterId: 'student-a', status: 'resolved' },
          { id: 'student-b', role: 'student' },
        ),
      (err) => err.statusCode === 400,
    )

    const pendingClaim = {
      id: 'claim-1',
      ownerId: 'student-a',
      claimantId: 'student-b',
      status: 'pending',
    }
    assert.throws(
      () => assertCanReviewClaim(pendingClaim, { id: 'student-b', role: 'student' }),
      (err) => err.statusCode === 403,
    )
    assert.throws(
      () => assertCanReviewClaim(pendingClaim, { id: 'student-c', role: 'student' }),
      (err) => err.statusCode === 403,
    )
    assert.throws(
      () =>
        assertCanReviewClaim(
          { ...pendingClaim, status: 'approved' },
          { id: 'student-a', role: 'student' },
        ),
      (err) => err.statusCode === 400,
    )
    assert.doesNotThrow(() =>
      assertCanReviewClaim(pendingClaim, { id: 'student-a', role: 'student' }),
    )
    assert.doesNotThrow(() =>
      assertCanReviewClaim(pendingClaim, { id: 'admin-1', role: 'admin' }),
    )
  })

  it('verifies hardened RLS, non-recursive profiles, backend-only grants, and ai_metadata exclusion', () => {
    const rlsSql = fs
      .readFileSync(
        path.resolve(process.cwd(), '../supabase/migrations/202612150002_rls_policies.sql'),
        'utf8',
      )
      .replace(/--.*$/gm, '')

    // Non-recursive profiles role lookup
    assert.match(rlsSql, /create or replace function public\.get_user_role/i)
    assert.match(rlsSql, /role = public\.get_user_role\(auth\.uid\(\)\)/i)
    assert.doesNotMatch(rlsSql, /select p\.role from public\.profiles p/i)

    // Hardened claims, verification responses/questions, item_images, and recovery_records policies
    assert.match(rlsSql, /public\.is_valid_claim_target\(item_type, lost_item_id, found_item_id, owner_id\)/i)
    assert.match(rlsSql, /create trigger trg_enforce_claim_integrity/i)
    assert.match(rlsSql, /public\.can_submit_verification_response\(claim_id, question_id, auth\.uid\(\)\)/i)
    assert.match(rlsSql, /public\.owns_item\(item_type, lost_item_id, found_item_id, auth\.uid\(\)\)/i)
    assert.match(rlsSql, /c\.status = 'approved'/i)

    const grantsSql = fs
      .readFileSync(
        path.resolve(process.cwd(), '../supabase/migrations/202612150005_explicit_grants.sql'),
        'utf8',
      )
      .replace(/--.*$/gm, '')
    const grantStmts = grantsSql
      .split(';')
      .map((s) => s.trim())
      .filter(Boolean)

    // ai_metadata must never be granted to anon or authenticated
    const clientItemGrants = grantStmts.filter(
      (s) =>
        /\bpublic\.(lost_items|found_items)\b/i.test(s) &&
        /\bto\s+(anon|authenticated)\b/i.test(s),
    )
    assert.ok(clientItemGrants.length >= 4)
    for (const stmt of clientItemGrants) {
      assert.doesNotMatch(stmt, /\bai_metadata\b/i)
    }

    // Backend-only write tables must have no INSERT/UPDATE/DELETE granted to anon or authenticated
    const sensitiveTables = [
      'item_images',
      'verification_questions',
      'ai_matches',
      'ownership_claims',
      'verification_responses',
      'recovery_records',
      'admin_activity_logs',
    ]
    for (const table of sensitiveTables) {
      const writeGrants = grantStmts.filter(
        (s) =>
          /^\s*grant\s+(insert|update|delete|select,\s*insert)/i.test(s) &&
          new RegExp(`\\bpublic\\.${table}\\b`, 'i').test(s) &&
          /\bto\s+(anon|authenticated)\b/i.test(s),
      )
      assert.equal(writeGrants.length, 0, `Unexpected client write grant on ${table}`)
    }
  })

  it('separates anon campus_locations RLS from is_admin(), enforces unique approved claim/recovery indexes, and blocks concurrent item approvals', () => {
    const rlsSql = fs
      .readFileSync(
        path.resolve(process.cwd(), '../supabase/migrations/202612150002_rls_policies.sql'),
        'utf8',
      )
      .replace(/--.*$/gm, '')

    // Anon campus_locations SELECT policy must not invoke public.is_admin()
    const anonLocPolicy = rlsSql.match(
      /create policy "Anon can read active campus locations"[\s\S]*?;/i,
    )
    assert.ok(anonLocPolicy, 'Missing dedicated anon policy on campus_locations')
    assert.doesNotMatch(anonLocPolicy[0], /is_admin/i)
    assert.match(anonLocPolicy[0], /to anon\s+using \(is_active = true\)/i)

    // Partial unique indexes prevent simultaneous approval / recovery conflicts
    assert.match(rlsSql, /create unique index if not exists idx_unique_approved_claim_per_lost_item/i)
    assert.match(rlsSql, /create unique index if not exists idx_unique_approved_claim_per_found_item/i)
    assert.match(rlsSql, /create unique index if not exists idx_unique_recovery_per_lost_item/i)
    assert.match(rlsSql, /create unique index if not exists idx_unique_recovery_per_found_item/i)

    // In-process approval lock rejects simultaneous approvals for the same item
    const release = acquireItemApprovalLock('item-concurrent-1')
    try {
      assert.throws(
        () => acquireItemApprovalLock('item-concurrent-1'),
        (err) => err.statusCode === 409,
      )
    } finally {
      release()
    }
    const releaseAgain = acquireItemApprovalLock('item-concurrent-1')
    releaseAgain()
  })

  it('verifies additive migration 202612270001 enforces geo/JSONB integrity, least-privilege grants, and no anon/client geo exposure', () => {
    const migPath = path.resolve(
      process.cwd(),
      '../supabase/migrations/202612270001_map_and_profile_upgrade.sql',
    )
    const sql = fs.readFileSync(migPath, 'utf8').replace(/--.*$/gm, '')

    // Geo columns and paired + verified constraints
    assert.match(sql, /add column if not exists latitude/i)
    assert.match(sql, /add column if not exists longitude/i)
    assert.match(sql, /chk_campus_locations_geo_pair/i)
    assert.match(sql, /chk_campus_locations_verified_requires_coords/i)
    assert.match(sql, /chk_lost_items_geo_pair/i)
    assert.match(sql, /chk_found_items_geo_pair/i)

    // Strict Boolean notification_preferences JSONB validation
    assert.match(sql, /chk_profiles_notification_preferences_valid/i)
    assert.match(sql, /jsonb_typeof\(notification_preferences\)\s*=\s*'object'/i)
    assert.match(sql, /jsonb_typeof\(notification_preferences->'aiMatches'\)\s*=\s*'boolean'/i)

    // Least privilege: no anon grants, no client grants on lost_items/found_items/campus_locations
    assert.doesNotMatch(sql, /\bto\s+anon\b/i)
    assert.doesNotMatch(sql, /\bon\s+table\s+public\.(lost_items|found_items|campus_locations)\s+to\b/i)
    assert.match(sql, /grant select \(college_name, department, year_of_study, notification_preferences\)\s+on table public\.profiles to authenticated/i)
    assert.match(sql, /grant update \(college_name, department, year_of_study, notification_preferences\)\s+on table public\.profiles to authenticated/i)
    assert.doesNotMatch(sql, /grant update[\s\S]*?\brole\b/i)
    assert.doesNotMatch(sql, /\bai_metadata\b/i)
    assert.doesNotMatch(sql, /\bexpected_answer_hint\b/i)
  })

  it('validates notification_preferences booleans and hides report coordinates from unauthenticated viewers', () => {
    // Reject malformed payloads
    assert.throws(() => validateNotificationPreferences(null), (e) => e.statusCode === 400)
    assert.throws(() => validateNotificationPreferences([]), (e) => e.statusCode === 400)
    assert.throws(() => validateNotificationPreferences('true'), (e) => e.statusCode === 400)
    assert.throws(
      () => validateNotificationPreferences({ aiMatches: 'true' }),
      (e) => e.statusCode === 400,
    )
    assert.throws(
      () => validateNotificationPreferences({ unknownFlag: true }),
      (e) => e.statusCode === 400,
    )

    const validPartial = validateNotificationPreferences({ aiMatches: false })
    assert.deepEqual(validPartial, {
      aiMatches: false,
      claimUpdates: true,
      recoveryUpdates: true,
    })

    // Paired coordinate validation
    assert.deepEqual(parseGeoPair('', ''), { latitude: null, longitude: null })
    assert.throws(() => parseGeoPair(17.5, ''), (e) => e.statusCode === 400)
    assert.throws(() => parseGeoPair('', 78.5), (e) => e.statusCode === 400)
    assert.throws(() => parseGeoPair(99, 78.5), (e) => e.statusCode === 400)

    // Unauthenticated viewer receives no precise coordinates
    const sampleRow = { coord_x: 46, coord_y: 32, latitude: 17.385, longitude: 78.4867 }
    assert.deepEqual(sanitizeItemCoordinatesForViewer(sampleRow, null), {
      coordinates: null,
      latitude: null,
      longitude: null,
    })
    assert.deepEqual(sanitizeItemCoordinatesForViewer(sampleRow, { id: 'u1', role: 'student' }), {
      coordinates: { x: 46, y: 32 },
      latitude: 17.385,
      longitude: 78.4867,
    })
  })

  it('verifies client auth redirect sanitization, password strength, and Google Maps URL builders', async () => {
    const { sanitizeRedirectPath, evaluatePasswordStrength } = await import(
      '../../client/src/utils/authHelpers.js'
    )
    const { buildGoogleMapsDirectionsUrl, buildGoogleMapsSearchUrl } = await import(
      '../../client/src/utils/mapHelpers.js'
    )

    assert.equal(sanitizeRedirectPath('/explore?type=lost'), '/explore?type=lost')
    assert.equal(sanitizeRedirectPath('https://evil.example.com'), '/dashboard')
    assert.equal(sanitizeRedirectPath('//evil.example.com'), '/dashboard')
    assert.equal(sanitizeRedirectPath('/login'), '/dashboard')
    assert.equal(sanitizeRedirectPath('/register'), '/dashboard')

    assert.equal(evaluatePasswordStrength('12345').checks.minLength, false)
    assert.equal(evaluatePasswordStrength('Abcdef1!').score, 4)

    assert.equal(
      buildGoogleMapsSearchUrl({ latitude: 17.385, longitude: 78.4867 }),
      'https://www.google.com/maps/search/?api=1&query=17.385000%2C78.486700',
    )
    assert.equal(
      buildGoogleMapsDirectionsUrl({ destination: 'Central Library' }),
      'https://www.google.com/maps/dir/?api=1&destination=Central%20Library',
    )
  })
})
