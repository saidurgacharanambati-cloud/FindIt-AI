import L from 'leaflet'
import {
  AlertTriangle,
  CheckCircle2,
  Crosshair,
  ExternalLink,
  Loader2,
  RefreshCw,
  Trash2,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Circle,
  MapContainer,
  Marker,
  TileLayer,
  useMap,
  useMapEvents,
} from 'react-leaflet'
import {
  UNCONFIGURED_MAP_CENTER,
  UNCONFIGURED_MAP_ZOOM,
  buildGoogleMapsSearchUrl,
  getAccuracyQuality,
  hasGeoCoordinates,
  requestBrowserGeolocation,
} from '../../utils/mapHelpers'

function createPinIcon(tone = 'indigo') {
  const bg =
    tone === 'lost'
      ? '#e11d48'
      : tone === 'found'
        ? '#059669'
        : tone === 'recovery'
          ? '#9333ea'
          : '#4f46e5'

  return L.divIcon({
    className: 'findit-picker-pin',
    html: `<div style="width:22px;height:22px;border-radius:9999px;background:${bg};border:3px solid #ffffff;box-shadow:0 3px 10px rgba(15,23,42,0.35);"></div>`,
    iconSize: [22, 22],
    iconAnchor: [11, 11],
  })
}

function PickerViewportUpdater({ center, zoom }) {
  const map = useMap()
  useEffect(() => {
    if (!center) return
    map.setView(center, zoom, { animate: true })
  }, [map, center, zoom])
  return null
}

function PickerMapClick({ onSelect }) {
  useMapEvents({
    click(e) {
      onSelect({
        latitude: Number(e.latlng.lat.toFixed(6)),
        longitude: Number(e.latlng.lng.toFixed(6)),
      })
    },
  })
  return null
}

function GpsLocationPicker({
  mode = 'lost',
  value,
  onChange,
  confirmed = false,
  onConfirmChange,
}) {
  const [locating, setLocating] = useState(false)
  const [gpsError, setGpsError] = useState('')
  const [tileError, setTileError] = useState(false)
  const markerRef = useRef(null)

  const hasCoords = hasGeoCoordinates(value)
  const accuracyInfo = getAccuracyQuality(value?.accuracy)

  const viewportCenter = hasCoords
    ? [value.latitude, value.longitude]
    : UNCONFIGURED_MAP_CENTER
  const viewportZoom = hasCoords ? 17 : UNCONFIGURED_MAP_ZOOM

  const pinTone =
    mode === 'found' ? 'found' : mode === 'recovery' ? 'recovery' : 'lost'

  const pinIcon = useMemo(() => createPinIcon(pinTone), [pinTone])

  const handleCaptureGps = async () => {
    setLocating(true)
    setGpsError('')
    try {
      const fix = await requestBrowserGeolocation()
      onChange({
        ...value,
        latitude: fix.latitude,
        longitude: fix.longitude,
        accuracy: fix.accuracy,
        capturedAt: fix.capturedAt,
        source: 'gps',
      })
      onConfirmChange?.(false)
    } catch (err) {
      setGpsError(err.message || 'Unable to access GPS location.')
    } finally {
      setLocating(false)
    }
  }

  const handleManualPick = ({ latitude, longitude }) => {
    setGpsError('')
    onChange({
      ...value,
      latitude,
      longitude,
      accuracy: null,
      capturedAt: new Date().toISOString(),
      source: 'manual',
    })
    onConfirmChange?.(false)
  }

  const handleClear = () => {
    setGpsError('')
    onChange({
      ...value,
      latitude: null,
      longitude: null,
      accuracy: null,
      capturedAt: null,
      source: 'manual',
      locationName: '',
      locationDescription: '',
    })
    onConfirmChange?.(false)
  }

  const gmapsUrl = buildGoogleMapsSearchUrl({
    latitude: value?.latitude,
    longitude: value?.longitude,
    query: value?.locationName,
  })

  return (
    <div className="space-y-4">
      {/* Action Bar: Use My Current Location + Google Maps Preview + Clear */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCaptureGps}
            disabled={locating}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-blue-500 disabled:opacity-50"
          >
            {locating ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Crosshair className="h-4 w-4" />
            )}
            {locating ? 'Getting GPS Location...' : 'Use My Current Location'}
          </button>

          {gpsError && (
            <button
              type="button"
              onClick={handleCaptureGps}
              disabled={locating}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry GPS
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {gmapsUrl && (
            <a
              href={gmapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-indigo-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-indigo-400"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Preview in Google Maps
            </a>
          )}
          {hasCoords && (
            <button
              type="button"
              onClick={handleClear}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear Location
            </button>
          )}
        </div>
      </div>

      {gpsError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <span>{gpsError}</span>
        </div>
      )}

      {accuracyInfo && (
        <div
          className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
            accuracyInfo.level === 'good'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200'
              : accuracyInfo.level === 'moderate'
                ? 'border-blue-200 bg-blue-50 text-blue-800 dark:border-blue-500/30 dark:bg-blue-500/10 dark:text-blue-200'
                : 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200'
          }`}
        >
          <span className="font-medium">{accuracyInfo.label}</span>
          {value?.capturedAt && (
            <span className="text-[11px] opacity-80">
              Captured {new Date(value.capturedAt).toLocaleTimeString()}
            </span>
          )}
        </div>
      )}

      {/* Interactive Leaflet Map (Click or Drag Marker) */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span>
            {mode === 'lost'
              ? 'Tap anywhere on the map or drag the red marker to where you lost the item.'
              : mode === 'recovery'
                ? 'Tap or drag the purple pin to the safe handover / security office location.'
                : 'Use your current GPS or drag the green marker to confirm the fixed found location.'}
          </span>
          {hasCoords && (
            <span className="font-mono text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
              {value.latitude}, {value.longitude} ({value.source || 'manual'})
            </span>
          )}
        </div>

        <div className="relative h-64 w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-900 sm:h-72">
          {tileError && (
            <div className="absolute left-3 right-3 top-3 z-30 rounded-xl border border-amber-300 bg-amber-50/95 px-3 py-2 text-xs text-amber-900">
              Map tiles unavailable. You can still enter coordinates or landmark details below.
            </div>
          )}
          <MapContainer
            center={viewportCenter}
            zoom={viewportZoom}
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
            <PickerViewportUpdater center={viewportCenter} zoom={viewportZoom} />
            <PickerMapClick onSelect={handleManualPick} />

            {hasCoords && typeof value?.accuracy === 'number' && value.accuracy > 0 && (
              <Circle
                center={[value.latitude, value.longitude]}
                radius={Math.min(500, value.accuracy)}
                pathOptions={{
                  color: '#2563eb',
                  fillColor: '#3b82f6',
                  fillOpacity: 0.14,
                  weight: 1.5,
                }}
              />
            )}

            {hasCoords && (
              <Marker
                draggable
                position={[value.latitude, value.longitude]}
                icon={pinIcon}
                ref={markerRef}
                eventHandlers={{
                  dragend() {
                    const marker = markerRef.current
                    if (!marker) return
                    const pos = marker.getLatLng()
                    handleManualPick({
                      latitude: Number(pos.lat.toFixed(6)),
                      longitude: Number(pos.lng.toFixed(6)),
                    })
                  },
                }}
              />
            )}
          </MapContainer>
        </div>
      </div>

      {/* Confirm Location Control */}
      {hasCoords && onConfirmChange && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs dark:border-slate-800 dark:bg-slate-950">
          <div className="flex items-center gap-2">
            <CheckCircle2
              className={`h-4 w-4 ${
                confirmed ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'
              }`}
            />
            <span className="font-medium text-slate-700 dark:text-slate-300">
              {confirmed
                ? 'Location confirmed and ready to save.'
                : 'Adjust the marker if needed, then confirm this location.'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => onConfirmChange(!confirmed)}
            className={`rounded-xl px-3.5 py-1.5 font-semibold transition ${
              confirmed
                ? 'border border-slate-300 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                : 'bg-emerald-600 text-white hover:bg-emerald-500'
            }`}
          >
            {confirmed ? 'Change Location' : 'Confirm Location'}
          </button>
        </div>
      )}

      {/* Optional Landmark Name & Spot Description */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
            {mode === 'recovery'
              ? 'Safe Handover Spot / Office Name'
              : 'Location Name / Nearby Landmark (optional)'}
          </label>
          <input
            type="text"
            value={value?.locationName || ''}
            onChange={(e) =>
              onChange({ ...value, locationName: e.target.value })
            }
            placeholder={
              mode === 'recovery'
                ? 'e.g., Campus Security Desk, Library Counter'
                : 'e.g., Central Library 2nd Floor, North Gate Bench'
            }
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
            {mode === 'recovery'
              ? 'Handover / Recovery Instructions'
              : 'Spot Details / Landmark Notes (optional)'}
          </label>
          <input
            type="text"
            value={value?.locationDescription || ''}
            onChange={(e) =>
              onChange({ ...value, locationDescription: e.target.value })
            }
            placeholder={
              mode === 'recovery'
                ? 'e.g., Turned in to front desk officer; ask for lost & found log #12'
                : 'e.g., Beside the water fountain near the main staircase'
            }
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
        </div>
      </div>
    </div>
  )
}

export default GpsLocationPicker
