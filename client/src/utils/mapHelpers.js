/**
 * Official Google Maps URL builders (zero-cost, no billing/API keys required).
 * Follows https://developers.google.com/maps/documentation/urls/get-started (`api=1`).
 */

export function hasGeoCoordinates(obj) {
  return (
    obj &&
    typeof obj.latitude === 'number' &&
    typeof obj.longitude === 'number' &&
    Number.isFinite(obj.latitude) &&
    Number.isFinite(obj.longitude)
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

export function buildGoogleMapsDirectionsUrl({ latitude, longitude, destination }) {
  const hasCoords =
    typeof latitude === 'number' &&
    typeof longitude === 'number' &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude)

  const target = hasCoords
    ? `${latitude.toFixed(6)},${longitude.toFixed(6)}`
    : String(destination || '').trim()

  if (!target) return ''
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(target)}`
}

/**
 * Neutral default center (0, 0 at world zoom 2) when no campus coordinates are configured,
 * ensuring we never fabricate real campus building coordinates.
 */
export const UNCONFIGURED_MAP_CENTER = [20.0, 0.0]
export const UNCONFIGURED_MAP_ZOOM = 2
export const CAMPUS_MAP_ZOOM = 16
