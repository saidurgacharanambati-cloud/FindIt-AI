import { HttpError } from '../middleware/error.middleware.js'

const EARTH_RADIUS_METERS = 6371000
const VALID_LOCATION_SOURCES = new Set(['gps', 'manual', 'zone', 'unknown'])

function toRadians(deg) {
  return (deg * Math.PI) / 180
}

/**
 * Calculates great-circle distance in metres between two WGS84 coordinates
 * using the Haversine formula. Returns null if any coordinate is missing/invalid.
 */
export function haversineDistanceMeters(lat1, lng1, lat2, lng2) {
  const coords = [lat1, lng1, lat2, lng2]
  if (coords.some((v) => v === null || v === undefined || v === '')) {
    return null
  }
  const nLat1 = Number(lat1)
  const nLng1 = Number(lng1)
  const nLat2 = Number(lat2)
  const nLng2 = Number(lng2)

  if (
    !Number.isFinite(nLat1) ||
    !Number.isFinite(nLng1) ||
    !Number.isFinite(nLat2) ||
    !Number.isFinite(nLng2) ||
    nLat1 < -90 ||
    nLat1 > 90 ||
    nLat2 < -90 ||
    nLat2 > 90 ||
    nLng1 < -180 ||
    nLng1 > 180 ||
    nLng2 < -180 ||
    nLng2 > 180
  ) {
    return null
  }

  const dLat = toRadians(nLat2 - nLat1)
  const dLng = toRadians(nLng2 - nLng1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(nLat1)) *
      Math.cos(toRadians(nLat2)) *
      Math.sin(dLng / 2) ** 2

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return Math.round(EARTH_RADIUS_METERS * c)
}

export function formatDistance(meters) {
  if (typeof meters !== 'number' || !Number.isFinite(meters) || meters < 0) {
    return ''
  }
  if (meters < 1000) {
    return `${Math.round(meters)} m`
  }
  return `${(meters / 1000).toFixed(2).replace(/\.?0+$/, '')} km`
}

/**
 * Quantizes precise coordinates to ~110 m resolution (3 decimal places) for
 * non-authorized map previews so exact private coordinates are not leaked.
 */
export function approximateCoordinate(value) {
  if (value === null || value === undefined || value === '') return null
  const num = Number(value)
  if (!Number.isFinite(num)) return null
  return Number(num.toFixed(3))
}

export function parseAccuracyMeters(raw) {
  if (raw === undefined || raw === null || raw === '') return null
  const num = Number(raw)
  if (!Number.isFinite(num) || num < 0 || num > 100000) {
    throw new HttpError(400, 'Location accuracy must be a non-negative number in metres.')
  }
  return Number(num.toFixed(2))
}

export function parseLocationSource(raw, hasCoords = false) {
  if (raw === undefined || raw === null || raw === '') {
    return hasCoords ? 'manual' : 'zone'
  }
  const normalized = String(raw).trim().toLowerCase()
  if (!VALID_LOCATION_SOURCES.has(normalized)) {
    throw new HttpError(400, 'locationSource must be gps, manual, zone, or unknown.')
  }
  return normalized
}

export function parseCapturedAt(raw) {
  if (raw === undefined || raw === null || raw === '') return null
  const d = new Date(raw)
  if (Number.isNaN(d.getTime())) {
    throw new HttpError(400, 'locationCapturedAt must be a valid ISO timestamp.')
  }
  return d.toISOString()
}
