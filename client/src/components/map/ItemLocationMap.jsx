import L from 'leaflet'
import { AlertTriangle, ExternalLink, Navigation } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import {
  Circle,
  CircleMarker,
  MapContainer,
  Popup,
  TileLayer,
  useMap,
} from 'react-leaflet'
import {
  buildGoogleMapsDirectionsUrl,
  buildGoogleMapsSearchUrl,
  hasGeoCoordinates,
  hasRecoveryGeoCoordinates,
} from '../../utils/mapHelpers'

function ItemViewportFit({ points }) {
  const map = useMap()

  useEffect(() => {
    if (!points.length) return
    if (points.length >= 2) {
      map.fitBounds(L.latLngBounds(points), {
        padding: [42, 42],
        maxZoom: 17,
        animate: true,
      })
    } else {
      map.setView(points[0], 16, { animate: true })
    }
  }, [map, points])

  return null
}

/**
 * Shared read-only Leaflet + OpenStreetMap viewer for an individual item's
 * permitted report coordinates and authorized recovery location.
 */
function ItemLocationMap({ item, heightClass = 'h-60 sm:h-64' }) {
  const [tileError, setTileError] = useState(false)

  const hasItemCoords = hasGeoCoordinates(item)
  const hasRecoveryCoords =
    item?.type === 'found' &&
    Boolean(item?.exactLocationAuthorized) &&
    hasRecoveryGeoCoordinates(item)

  const points = useMemo(() => {
    const pts = []
    if (hasItemCoords) pts.push([item.latitude, item.longitude])
    if (hasRecoveryCoords) pts.push([item.recoveryLatitude, item.recoveryLongitude])
    return pts
  }, [hasItemCoords, hasRecoveryCoords, item])

  if (!points.length) return null

  const isLost = item.type === 'lost'
  const isHandedOver =
    item.type === 'found' && item.recoveryLocationStatus === 'handed_over'
  const isMoved =
    item.type === 'found' && item.recoveryLocationStatus === 'moved_to_safe_location'
  const itemFill = isLost ? '#e11d48' : '#059669'
  const itemSearchUrl = item.exactLocationAuthorized
    ? buildGoogleMapsSearchUrl({
        latitude: item.latitude,
        longitude: item.longitude,
        query: item.locationName || item.building,
      })
    : ''
  const itemDirUrl =
    item.exactLocationAuthorized && !isHandedOver && !isMoved
      ? buildGoogleMapsDirectionsUrl({
          latitude: item.latitude,
          longitude: item.longitude,
          travelMode: 'walking',
        })
      : ''
  const recDirUrl =
    hasRecoveryCoords && !isHandedOver
      ? buildGoogleMapsDirectionsUrl({
          latitude: item.recoveryLatitude,
          longitude: item.recoveryLongitude,
          travelMode: 'walking',
        })
      : ''

  return (
    <div className="space-y-2">
      <div
        className={`relative w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-900 ${heightClass}`}
      >
        {tileError && (
          <div className="absolute left-3 right-3 top-3 z-30 flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50/95 px-3 py-2 text-xs text-amber-900 shadow-xs">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
            <span>
              OpenStreetMap tiles are temporarily unavailable; coordinate details remain visible.
            </span>
          </div>
        )}

        <MapContainer
          center={points[0]}
          zoom={item.isApproximateLocation ? 15 : 16}
          minZoom={3}
          maxZoom={19}
          scrollWheelZoom
          className="h-full w-full"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
            maxZoom={19}
            eventHandlers={{
              tileerror: () => setTileError(true),
              load: () => setTileError(false),
            }}
          />

          <ItemViewportFit points={points} />

          {hasItemCoords && item.isApproximateLocation && (
            <Circle
              center={[item.latitude, item.longitude]}
              radius={140}
              pathOptions={{
                color: itemFill,
                fillColor: itemFill,
                fillOpacity: 0.14,
                weight: 1.5,
              }}
            />
          )}

          {hasItemCoords && (
            <CircleMarker
              center={[item.latitude, item.longitude]}
              radius={9}
              pathOptions={{
                color: '#ffffff',
                weight: 2.5,
                fillColor: itemFill,
                fillOpacity: 0.95,
              }}
            >
              <Popup>
                <div className="space-y-1.5 text-xs">
                  <p className="font-bold text-slate-900 dark:text-white">
                    {item.type === 'found'
                      ? 'Original Found Location'
                      : 'Reported Lost Location'}
                  </p>
                  <p className="text-slate-600 dark:text-slate-300">
                    {item.locationDescription ||
                      item.locationName ||
                      item.building ||
                      (item.isApproximateLocation
                        ? 'Approximate campus area'
                        : 'Saved report location')}
                  </p>
                  {(itemSearchUrl || itemDirUrl) && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {itemSearchUrl && (
                        <a
                          href={itemSearchUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-700"
                        >
                          <ExternalLink className="h-3 w-3" />
                          Maps
                        </a>
                      )}
                      {itemDirUrl && (
                        <a
                          href={itemDirUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-md bg-indigo-600 px-2 py-1 text-[11px] font-semibold text-white"
                        >
                          <Navigation className="h-3 w-3" />
                          Get Directions in Google Maps
                        </a>
                      )}
                    </div>
                  )}
                </div>
              </Popup>
            </CircleMarker>
          )}

          {hasRecoveryCoords && (
            <CircleMarker
              center={[item.recoveryLatitude, item.recoveryLongitude]}
              radius={10}
              pathOptions={{
                color: '#ffffff',
                weight: 2.5,
                fillColor: '#9333ea',
                fillOpacity: 0.96,
              }}
            >
              <Popup>
                <div className="space-y-1.5 text-xs">
                  <p className="font-bold text-purple-800 dark:text-purple-200">
                    Authorized Recovery Spot
                  </p>
                  <p className="text-slate-600 dark:text-slate-300">
                    {item.recoveryLocationDescription || 'Current safe handover location'}
                  </p>
                  {recDirUrl && (
                    <a
                      href={recDirUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-md bg-purple-600 px-2 py-1 text-[11px] font-semibold text-white"
                    >
                      <Navigation className="h-3 w-3" />
                      Get Directions in Google Maps
                    </a>
                  )}
                </div>
              </Popup>
            </CircleMarker>
          )}
        </MapContainer>
      </div>

      <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-500 dark:text-slate-400">
        {hasItemCoords && (
          <span className="inline-flex items-center gap-1.5">
            <span
              className={`h-2.5 w-2.5 rounded-full ${isLost ? 'bg-rose-600' : 'bg-emerald-600'}`}
            />
            {item.isApproximateLocation
              ? 'Approximate reported area'
              : item.type === 'found'
                ? 'Fixed original found spot'
                : 'Reported lost spot'}
          </span>
        )}
        {hasRecoveryCoords && (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-purple-600" />
            Authorized recovery spot
          </span>
        )}
      </div>
    </div>
  )
}

export default ItemLocationMap
