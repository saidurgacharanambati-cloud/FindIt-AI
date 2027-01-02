import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { describe, it } from 'node:test'
import {
  rankItemMatches,
  sanitizeMatchCandidate,
} from '../src/services/ai.service.js'
import {
  canViewerSeeExactLocation,
  sanitizeItemCoordinatesForViewer,
} from '../src/services/items.service.js'
import {
  approximateCoordinate,
  formatDistance,
  haversineDistanceMeters,
  parseAccuracyMeters,
  parseCapturedAt,
  parseLocationSource,
} from '../src/utils/geo.js'

describe('GPS Location, Haversine Matching & Coordinate Privacy', () => {
  it('computes Haversine distance accurately and handles missing or invalid inputs', () => {
    assert.equal(haversineDistanceMeters(17.445, 78.348, 17.445, 78.348), 0)
    const dist = haversineDistanceMeters(17.445, 78.348, 17.446, 78.349)
    assert.ok(dist > 130 && dist < 170, `Expected ~154 m, got ${dist}`)
    assert.equal(formatDistance(154), '154 m')
    assert.equal(formatDistance(1450), '1.45 km')

    assert.equal(haversineDistanceMeters(null, 78.3, 17.4, 78.3), null)
    assert.equal(haversineDistanceMeters(95, 78.3, 17.4, 78.3), null)
  })

  it('validates accuracy, locationSource, and timestamps while rejecting malformed values', () => {
    assert.equal(parseAccuracyMeters('14.567'), 14.57)
    assert.equal(parseAccuracyMeters(''), null)
    assert.throws(() => parseAccuracyMeters(-5), (e) => e.statusCode === 400)
    assert.throws(() => parseAccuracyMeters('abc'), (e) => e.statusCode === 400)

    assert.equal(parseLocationSource('gps'), 'gps')
    assert.equal(parseLocationSource(''), 'zone')
    assert.equal(parseLocationSource('', true), 'manual')
    assert.throws(() => parseLocationSource('satellite'), (e) => e.statusCode === 400)

    assert.ok(parseCapturedAt('2027-01-02T12:00:00.000Z').startsWith('2027-01-02'))
    assert.throws(() => parseCapturedAt('not-a-date'), (e) => e.statusCode === 400)
  })

  it('enforces two-tier coordinate privacy for anonymous, ordinary, and authorized viewers', () => {
    const row = {
      id: 'item-1',
      reporter_id: 'owner-1',
      coord_x: 46,
      coord_y: 32,
      latitude: 17.445123,
      longitude: 78.348912,
    }

    assert.equal(canViewerSeeExactLocation(row, null), false)
    assert.equal(canViewerSeeExactLocation(row, { id: 'other-1', role: 'student' }), false)
    assert.equal(canViewerSeeExactLocation(row, { id: 'owner-1', role: 'student' }), true)
    assert.equal(canViewerSeeExactLocation(row, { id: 'admin-1', role: 'admin' }), true)
    assert.equal(
      canViewerSeeExactLocation(row, { id: 'claimant-1', role: 'student' }, new Set(['item-1'])),
      true,
    )

    assert.deepEqual(sanitizeItemCoordinatesForViewer(row, null), {
      coordinates: null,
      latitude: null,
      longitude: null,
    })

    const approx = sanitizeItemCoordinatesForViewer(
      row,
      { id: 'other-1', role: 'student' },
      { exact: false },
    )
    assert.equal(approx.coordinates, null)
    assert.equal(approx.latitude, approximateCoordinate(17.445123))
    assert.equal(approx.longitude, approximateCoordinate(78.348912))
    assert.notEqual(approx.latitude, 17.445123)

    const sanitizedCandidate = sanitizeMatchCandidate(
      {
        id: 'found-1',
        reporterId: 'finder-1',
        latitude: 17.445123,
        longitude: 78.348912,
        recoveryLatitude: 17.449999,
        recoveryLongitude: 78.359999,
        recoveryLocationDescription: 'Security Office',
      },
      { id: 'other-2', role: 'student' },
      false,
    )
    assert.equal(sanitizedCandidate.exactLocationAuthorized, false)
    assert.equal(sanitizedCandidate.recoveryLatitude, null)
    assert.equal(sanitizedCandidate.recoveryLocationDescription, '')
  })

  it('uses Haversine proximity in AI matching fallback without matching unrelated items solely on distance', async () => {
    const prevKey = process.env.GEMINI_API_KEY
    process.env.GEMINI_API_KEY = ''
    try {
      const target = {
        id: 'lost-bottle',
        type: 'lost',
        title: 'Blue Water Bottle',
        category: 'Accessories',
        color: 'Blue',
        description: 'Insulated blue bottle',
        tags: ['bottle', 'blue'],
        latitude: 17.445,
        longitude: 78.348,
      }

      const candidates = [
        {
          id: 'found-far',
          type: 'found',
          title: 'Blue Water Bottle',
          category: 'Accessories',
          color: 'Blue',
          description: 'Insulated blue bottle',
          tags: ['bottle', 'blue'],
          latitude: 17.49,
          longitude: 78.39,
        },
        {
          id: 'found-near',
          type: 'found',
          title: 'Blue Water Bottle',
          category: 'Accessories',
          color: 'Blue',
          description: 'Insulated blue bottle',
          tags: ['bottle', 'blue'],
          latitude: 17.4452,
          longitude: 78.3482,
        },
        {
          id: 'found-unrelated-same-spot',
          type: 'found',
          title: 'Red Umbrella',
          category: 'Other',
          color: 'Red',
          description: 'Compact umbrella',
          tags: ['umbrella'],
          latitude: 17.445,
          longitude: 78.348,
        },
      ]

      const res = await rankItemMatches(target, candidates)
      assert.equal(res.source, 'heuristic')
      assert.equal(res.matches[0].itemId, 'found-near')
      assert.ok(res.matches[0].matchScore > res.matches[1].matchScore)
      assert.ok(typeof res.matches[0].distanceMeters === 'number')
      assert.equal(
        res.matches.some((m) => m.itemId === 'found-unrelated-same-spot'),
        false,
      )
    } finally {
      if (prevKey === undefined) delete process.env.GEMINI_API_KEY
      else process.env.GEMINI_API_KEY = prevKey
    }
  })

  it('verifies client GPS capture states (success, denied, timeout, unavailable, poor accuracy) and Google Maps URLs', async () => {
    const {
      buildGoogleMapsDirectionsUrl,
      buildGoogleMapsSearchUrl,
      getAccuracyQuality,
      requestBrowserGeolocation,
    } = await import('../../client/src/utils/mapHelpers.js')

    assert.equal(getAccuracyQuality(12).level, 'good')
    assert.equal(getAccuracyQuality(60).level, 'moderate')
    assert.equal(getAccuracyQuality(250).level, 'poor')

    assert.equal(
      buildGoogleMapsSearchUrl({ latitude: 17.445, longitude: 78.348 }),
      'https://www.google.com/maps/search/?api=1&query=17.445000%2C78.348000',
    )
    assert.equal(
      buildGoogleMapsDirectionsUrl({
        latitude: 17.445,
        longitude: 78.348,
        travelMode: 'walking',
      }),
      'https://www.google.com/maps/dir/?api=1&destination=17.445000%2C78.348000&travelmode=walking',
    )

    const originalGeo = globalThis.navigator?.geolocation
    try {
      // Unsupported
      Object.defineProperty(globalThis, 'navigator', {
        value: {},
        configurable: true,
      })
      await assert.rejects(
        () => requestBrowserGeolocation(),
        (err) => err.code === 'UNSUPPORTED',
      )

      // Success
      Object.defineProperty(globalThis, 'navigator', {
        value: {
          geolocation: {
            getCurrentPosition: (ok) =>
              ok({
                coords: { latitude: 17.445123, longitude: 78.348912, accuracy: 15 },
                timestamp: 1700000000000,
              }),
          },
        },
        configurable: true,
      })
      const fix = await requestBrowserGeolocation()
      assert.equal(fix.latitude, 17.445123)
      assert.equal(fix.accuracy, 15)

      // Permission denied, timeout, unavailable
      for (const [codeNum, expectedCode] of [
        [1, 'PERMISSION_DENIED'],
        [3, 'TIMEOUT'],
        [2, 'POSITION_UNAVAILABLE'],
      ]) {
        Object.defineProperty(globalThis, 'navigator', {
          value: {
            geolocation: {
              getCurrentPosition: (_ok, fail) => fail({ code: codeNum }),
            },
          },
          configurable: true,
        })
        await assert.rejects(
          () => requestBrowserGeolocation(),
          (err) => err.code === expectedCode,
        )
      }
    } finally {
      Object.defineProperty(globalThis, 'navigator', {
        value: { geolocation: originalGeo },
        configurable: true,
      })
    }
  })

  it('verifies incremental migration 202701020001 constraints and strict backend-only location privacy', () => {
    const sqlPath = path.resolve(
      process.cwd(),
      '../supabase/migrations/202701020001_gps_and_recovery_locations.sql',
    )
    const sql = fs.readFileSync(sqlPath, 'utf8').replace(/--.*$/gm, '')

    assert.match(sql, /add column if not exists location_accuracy/i)
    assert.match(sql, /add column if not exists recovery_latitude/i)
    assert.match(sql, /chk_lost_items_accuracy_non_negative/i)
    assert.match(sql, /chk_found_items_recovery_geo_pair/i)
    assert.match(sql, /chk_found_items_recovery_status/i)
    assert.match(sql, /chk_found_items_moved_requires_location/i)
    assert.match(sql, /create or replace function public\.protect_found_item_locations/i)
    assert.match(sql, /revoke all on function public\.protect_found_item_locations\(\) from public, anon, authenticated/i)
    assert.match(sql, /revoke all \(\s*latitude,\s*longitude,/i)
    assert.doesNotMatch(sql, /revoke\s+select\s*,/i)
    assert.doesNotMatch(sql, /\bgrant\b/i)
  })
})
