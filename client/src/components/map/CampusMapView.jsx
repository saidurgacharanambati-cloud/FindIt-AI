import L from 'leaflet'
import { AlertTriangle, Compass, ExternalLink, Navigation } from 'lucide-react'
import { useEffect, useState } from 'react'
import {
  CircleMarker,
  MapContainer,
  Marker,
  Popup,
  TileLayer,
  useMap,
  useMapEvents,
} from 'react-leaflet'
import { Link } from 'react-router-dom'
import {
  CAMPUS_MAP_ZOOM,
  UNCONFIGURED_MAP_CENTER,
  UNCONFIGURED_MAP_ZOOM,
  buildGoogleMapsDirectionsUrl,
  buildGoogleMapsSearchUrl,
  hasGeoCoordinates,
} from '../../utils/mapHelpers'

function createBuildingDivIcon(shortCode, count, selected) {
  const badge =
    count > 0
      ? `<span style="margin-left:4px;background:${selected ? '#ffffff' : '#4f46e5'};color:${selected ? '#4f46e5' : '#ffffff'};border-radius:9999px;padding:1px 6px;font-size:10px;font-weight:700;">${count}</span>`
      : ''
  return L.divIcon({
    className: 'findit-building-marker',
    html: `<div style="display:inline-flex;align-items:center;white-space:nowrap;border-radius:10px;border:2px solid ${selected ? '#4f46e5' : '#cbd5e1'};background:${selected ? '#4f46e5' : '#ffffff'};color:${selected ? '#ffffff' : '#0f172a'};padding:4px 8px;font-size:11px;font-weight:700;box-shadow:0 4px 12px rgba(15,23,42,0.18);">${shortCode}${badge}</div>`,
    iconSize: [68, 28],
    iconAnchor: [34, 14],
  })
}

function MapViewportController({ center, zoom, resetSignal }) {
  const map = useMap()

  useEffect(() => {
    if (!center) return
    map.setView(center, zoom, { animate: true })
  }, [map, center, zoom, resetSignal])

  return null
}

function MapClickHandler({ onMapClick }) {
  useMapEvents({
    click(e) {
      if (onMapClick) {
        onMapClick({
          latitude: Number(e.latlng.lat.toFixed(6)),
          longitude: Number(e.latlng.lng.toFixed(6)),
        })
      }
    },
  })
  return null
}

function CampusMapView({
  zones = [],
  items = [],
  selectedZoneName = null,
  onSelectZone = null,
  pickerMode = false,
  pickedCoords = null,
  onPickCoords = null,
  userLocation = null,
  resetSignal = 0,
  heightClass = 'h-[480px]',
}) {
  const [tileError, setTileError] = useState(false)

  const geoZones = zones.filter((z) => hasGeoCoordinates(z))
  const geoItems = items.filter((item) => {
    if (hasGeoCoordinates(item)) return true
    const matchedZone = geoZones.find((z) => z.name === item.building)
    return Boolean(matchedZone)
  })

  // Compute initial viewport center cleanly from verified/configured coordinates or user/picked position
  let targetCenter = UNCONFIGURED_MAP_CENTER
  let targetZoom = UNCONFIGURED_MAP_ZOOM

  if (pickerMode && hasGeoCoordinates(pickedCoords)) {
    targetCenter = [pickedCoords.latitude, pickedCoords.longitude]
    targetZoom = CAMPUS_MAP_ZOOM
  } else if (userLocation && hasGeoCoordinates(userLocation)) {
    targetCenter = [userLocation.latitude, userLocation.longitude]
    targetZoom = CAMPUS_MAP_ZOOM
  } else if (selectedZoneName) {
    const activeZone = geoZones.find((z) => z.name === selectedZoneName)
    if (activeZone) {
      targetCenter = [activeZone.latitude, activeZone.longitude]
      targetZoom = 17
    }
  } else if (geoZones.length > 0) {
    const avgLat = geoZones.reduce((sum, z) => sum + z.latitude, 0) / geoZones.length
    const avgLng = geoZones.reduce((sum, z) => sum + z.longitude, 0) / geoZones.length
    targetCenter = [avgLat, avgLng]
    targetZoom = CAMPUS_MAP_ZOOM
  }

  return (
    <div className={`relative w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-900 ${heightClass}`}>
      {tileError && (
        <div className="absolute left-3 right-3 top-3 z-30 flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50/95 px-3 py-2 text-xs text-amber-900 shadow-md dark:border-amber-500/40 dark:bg-slate-900/95 dark:text-amber-200">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
          <span>
            Map tiles are temporarily unavailable. Verify internet connectivity or retry
            OpenStreetMap loading.
          </span>
        </div>
      )}

      <MapContainer
        center={targetCenter}
        zoom={targetZoom}
        minZoom={2}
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

        <MapViewportController
          center={targetCenter}
          zoom={targetZoom}
          resetSignal={resetSignal}
        />

        {pickerMode && <MapClickHandler onMapClick={onPickCoords} />}

        {/* Campus Building Markers */}
        {geoZones.map((zone) => {
          const count = items.filter((i) => i.building === zone.name).length
          const isSelected = selectedZoneName === zone.name
          const searchUrl = buildGoogleMapsSearchUrl({
            latitude: zone.latitude,
            longitude: zone.longitude,
            query: zone.googleMapsQuery || zone.name,
          })
          const dirUrl = buildGoogleMapsDirectionsUrl({
            latitude: zone.latitude,
            longitude: zone.longitude,
            destination: zone.googleMapsQuery || zone.name,
          })

          return (
            <Marker
              key={zone.id || zone.shortCode || zone.name}
              position={[zone.latitude, zone.longitude]}
              icon={createBuildingDivIcon(zone.shortCode, count, isSelected)}
              eventHandlers={{
                click: () => onSelectZone?.(isSelected ? null : zone.name),
              }}
            >
              <Popup>
                <div className="min-w-[190px] space-y-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-900 dark:text-white">
                      {zone.name}
                    </span>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                        zone.isVerifiedCoordinate
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {zone.isVerifiedCoordinate ? 'Verified' : 'Configured'}
                    </span>
                  </div>
                  {zone.description && (
                    <p className="text-slate-600 dark:text-slate-300">
                      {zone.description}
                    </p>
                  )}
                  <p className="font-medium text-indigo-600 dark:text-indigo-400">
                    {count} active report{count === 1 ? '' : 's'}
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {searchUrl && (
                      <a
                        href={searchUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-800 hover:bg-slate-200"
                      >
                        <ExternalLink className="h-3 w-3" />
                        Google Maps
                      </a>
                    )}
                    {dirUrl && (
                      <a
                        href={dirUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-md bg-indigo-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-indigo-500"
                      >
                        <Navigation className="h-3 w-3" />
                        Directions
                      </a>
                    )}
                  </div>
                </div>
              </Popup>
            </Marker>
          )
        })}

        {/* Lost & Found Item Markers (using building-level / general coordinates) */}
        {!pickerMode &&
          geoItems.map((item, idx) => {
            const zone = geoZones.find((z) => z.name === item.building)
            const baseLat = hasGeoCoordinates(item) ? item.latitude : zone?.latitude
            const baseLng = hasGeoCoordinates(item) ? item.longitude : zone?.longitude
            if (baseLat === undefined || baseLng === undefined) return null

            // Slight deterministic jitter when multiple reports share a building center so pins stay clickable
            const offset = ((idx % 5) - 2) * 0.00009
            const lat = baseLat + offset
            const lng = baseLng - offset

            const isLost = item.type === 'lost'
            const gmapsUrl = buildGoogleMapsDirectionsUrl({
              latitude: lat,
              longitude: lng,
              destination: item.building,
            })

            return (
              <CircleMarker
                key={item.id}
                center={[lat, lng]}
                radius={8}
                pathOptions={{
                  color: '#ffffff',
                  weight: 2,
                  fillColor: isLost ? '#e11d48' : '#059669',
                  fillOpacity: 0.92,
                }}
              >
                <Popup>
                  <div className="min-w-[190px] space-y-1.5 text-xs">
                    <span
                      className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold uppercase text-white ${
                        isLost ? 'bg-rose-600' : 'bg-emerald-600'
                      }`}
                    >
                      {item.type}
                    </span>
                    <p className="font-bold text-slate-900 dark:text-white">
                      {item.title}
                    </p>
                    <p className="text-slate-600 dark:text-slate-300">
                      {item.category} • {item.building || 'Campus Grounds'}
                    </p>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <Link
                        to={`/items/${item.id}`}
                        className="inline-flex items-center gap-1 rounded-md bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-indigo-500"
                      >
                        View Details
                      </Link>
                      {gmapsUrl && (
                        <a
                          href={gmapsUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-800 hover:bg-slate-200"
                        >
                          <Navigation className="h-3 w-3" />
                          Directions
                        </a>
                      )}
                    </div>
                  </div>
                </Popup>
              </CircleMarker>
            )
          })}

        {/* Picker Pin */}
        {pickerMode && hasGeoCoordinates(pickedCoords) && (
          <CircleMarker
            center={[pickedCoords.latitude, pickedCoords.longitude]}
            radius={9}
            pathOptions={{
              color: '#ffffff',
              weight: 2.5,
              fillColor: '#4f46e5',
              fillOpacity: 1,
            }}
          />
        )}

        {/* Current User Location (explicit permission only; ephemeral) */}
        {userLocation && hasGeoCoordinates(userLocation) && (
          <CircleMarker
            center={[userLocation.latitude, userLocation.longitude]}
            radius={7}
            pathOptions={{
              color: '#ffffff',
              weight: 2,
              fillColor: '#2563eb',
              fillOpacity: 0.95,
            }}
          >
            <Popup>
              <div className="flex items-center gap-1.5 text-xs font-semibold">
                <Compass className="h-3.5 w-3.5 text-blue-600" />
                Your current browser location (not saved)
              </div>
            </Popup>
          </CircleMarker>
        )}
      </MapContainer>
    </div>
  )
}

export default CampusMapView
