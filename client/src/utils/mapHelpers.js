/**
 * Official Google Maps URL builders & client-side geo helpers
 * (zero-cost, no billing/API keys required).
 */

const EARTH_RADIUS_METERS = 6371000

export function hasGeoCoordinates(obj) {
  return (
    obj &&
    typeof obj.latitude === 'number' &&
    typeof obj.longitude === 'number' &&
    Number.isFinite(obj.latitude) &&
    Number.isFinite(obj.longitude)
  )
}

export function hasRecoveryGeoCoordinates(obj) {
  return (
    obj &&
    typeof obj.recoveryLatitude === 'number' &&
    typeof obj.recoveryLongitude === 'number' &&
    Number.isFinite(obj.recoveryLatitude) &&
    Number.isFinite(obj.recoveryLongitude)
  )
}

export function buildGoogleMapsSearchUrl({ latitude, longitude, query }) {
  const hasCoords =
    typeof latitude === 'number' &&
    typeof longitude === 'number' &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude)

  const target = hasCoords
    ? `${latitude.toFixed(6)},${longitude.toFixed(6)}`
    : String(query || '').trim()

  if (!target) return ''
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(target)}`
}

export function buildGoogleMapsDirectionsUrl({
  latitude,
  longitude,
  destination,
  travelMode = '',
}) {
  const hasCoords =
    typeof latitude === 'number' &&
    typeof longitude === 'number' &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude)

  const target = hasCoords
    ? `${latitude.toFixed(6)},${longitude.toFixed(6)}`
    : String(destination || '').trim()

  if (!target) return ''
  const modeParam = travelMode
    ? `&travelmode=${encodeURIComponent(travelMode)}`
    : ''
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(target)}${modeParam}`
}

export function haversineDistanceMeters(lat1, lng1, lat2, lng2) {
  if (
    [lat1, lng1, lat2, lng2].some(
      (v) => typeof v !== 'number' || !Number.isFinite(v),
    )
  ) {
    return null
  }
  const toRad = (deg) => (deg * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2
  return Math.round(EARTH_RADIUS_METERS * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)))
}

export function formatDistance(meters) {
  if (typeof meters !== 'number' || !Number.isFinite(meters) || meters < 0) {
    return ''
  }
  if (meters < 1000) return `${Math.round(meters)} m`
  return `${(meters / 1000).toFixed(2).replace(/\.?0+$/, '')} km`
}

export function getAccuracyQuality(accuracyMeters) {
  if (typeof accuracyMeters !== 'number' || !Number.isFinite(accuracyMeters)) {
    return null
  }
  if (accuracyMeters <= 25) {
    return { level: 'good', label: `High GPS precision (±${Math.round(accuracyMeters)} m)` }
  }
  if (accuracyMeters <= 100) {
    return { level: 'moderate', label: `Moderate GPS accuracy (±${Math.round(accuracyMeters)} m)` }
  }
  return {
    level: 'poor',
    label: `Low GPS accuracy (±${Math.round(accuracyMeters)} m) — verify or drag pin manually`,
  }
}

/**
 * Invokes browser Geolocation API strictly after user interaction (no background tracking).
 */
export function requestBrowserGeolocation({
  enableHighAccuracy = true,
  timeout = 12000,
  maximumAge = 0,
} = {}) {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject({
        code: 'UNSUPPORTED',
        message: 'Geolocation is not supported by this browser. Click the map below to choose a location manually.',
      })
      return
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          latitude: Number(position.coords.latitude.toFixed(6)),
          longitude: Number(position.coords.longitude.toFixed(6)),
          accuracy:
            typeof position.coords.accuracy === 'number'
              ? Number(position.coords.accuracy.toFixed(2))
              : null,
          capturedAt: new Date(position.timestamp || Date.now()).toISOString(),
        })
      },
      (err) => {
        if (err.code === 1) {
          reject({
            code: 'PERMISSION_DENIED',
            message:
              'Location permission was denied. Allow browser location access to retry, or click directly on the map below.',
          })
        } else if (err.code === 3) {
          reject({
            code: 'TIMEOUT',
            message:
              'GPS lookup timed out. Retry outdoors/near a window, or select the spot manually on the map.',
          })
        } else {
          reject({
            code: 'POSITION_UNAVAILABLE',
            message:
              'Current GPS coordinates are temporarily unavailable. You can retry or place the marker manually on the map.',
          })
        }
      },
      { enableHighAccuracy, timeout, maximumAge },
    )
  })
}

/**
 * Neutral fallback viewport when no coordinates are selected yet (never fabricates campus coordinates).
 */
export const UNCONFIGURED_MAP_CENTER = [20.0, 0.0]
export const UNCONFIGURED_MAP_ZOOM = 2
