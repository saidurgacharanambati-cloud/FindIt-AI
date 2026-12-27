import {
  Crosshair,
  ExternalLink,
  Info,
  MapPin,
  Navigation,
  RotateCcw,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import CampusMapView from '../components/map/CampusMapView'
import EmptyState from '../components/ui/EmptyState'
import { CAMPUS_ZONES, ITEM_CATEGORIES } from '../constants/campus'
import { useAuth } from '../context/useAuth'
import { fetchItems, fetchLocations } from '../services/api'
import {
  buildGoogleMapsDirectionsUrl,
  buildGoogleMapsSearchUrl,
  hasGeoCoordinates,
} from '../utils/mapHelpers'

function CampusMapPage() {
  const { isAdmin } = useAuth()
  const [searchParams] = useSearchParams()
  const [zones, setZones] = useState(CAMPUS_ZONES)
  const [items, setItems] = useState([])
  const [selectedZone, setSelectedZone] = useState(
    () => searchParams.get('building') || null,
  )
  const [typeFilter, setTypeFilter] = useState('all')
  const [categoryFilter, setCategoryFilter] = useState('All')
  const [userLocation, setUserLocation] = useState(null)
  const [locationMessage, setLocationMessage] = useState('')
  const [locating, setLocating] = useState(false)
  const [resetSignal, setResetSignal] = useState(0)

  useEffect(() => {
    Promise.allSettled([
      fetchLocations(),
      fetchItems({ status: 'open', limit: 100 }),
    ]).then(([locRes, itemRes]) => {
      if (locRes.status === 'fulfilled' && locRes.value.length > 0) {
        setZones(locRes.value)
      }
      if (itemRes.status === 'fulfilled') {
        setItems(itemRes.value)
      }
    })
  }, [])

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (typeFilter !== 'all' && item.type !== typeFilter) return false
      if (categoryFilter !== 'All' && item.category !== categoryFilter) return false
      if (selectedZone && item.building !== selectedZone) return false
      return true
    })
  }, [items, typeFilter, categoryFilter, selectedZone])

  const selectedZoneMeta = useMemo(
    () => zones.find((z) => z.name === selectedZone) || null,
    [zones, selectedZone],
  )

  const verifiedGeoZones = useMemo(
    () => zones.filter((z) => hasGeoCoordinates(z)),
    [zones],
  )

  const handleUseMyLocation = () => {
    if (!navigator?.geolocation) {
      setLocationMessage('Geolocation is not supported by your browser.')
      return
    }
    setLocating(true)
    setLocationMessage('')
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLocation({
          latitude: Number(pos.coords.latitude.toFixed(6)),
          longitude: Number(pos.coords.longitude.toFixed(6)),
        })
        setLocating(false)
        setLocationMessage(
          'Showing your current browser position temporarily (never stored on the server).',
        )
      },
      (err) => {
        setLocating(false)
        if (err.code === err.PERMISSION_DENIED) {
          setLocationMessage(
            'Location permission was denied. Map browsing continues normally without GPS.',
          )
        } else {
          setLocationMessage('Unable to detect your current location right now.')
        }
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 },
    )
  }

  const handleResetView = () => {
    setSelectedZone(null)
    setUserLocation(null)
    setResetSignal((n) => n + 1)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Geographical Campus Map
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Powered by Leaflet &amp; OpenStreetMap with external Google Maps links for campus navigation.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {['all', 'lost', 'found'].map((val) => (
            <button
              key={val}
              type="button"
              onClick={() => setTypeFilter(val)}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold capitalize transition ${
                typeFilter === val
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              {val}
            </button>
          ))}

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter map by category"
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
          >
            <option value="All">All Categories</option>
            {ITEM_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleUseMyLocation}
            disabled={locating}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
          >
            <Crosshair className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
            {locating ? 'Locating...' : 'My Location'}
          </button>

          <button
            type="button"
            onClick={handleResetView}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset View
          </button>
        </div>
      </div>

      {/* Coordinate Verification Notice */}
      {verifiedGeoZones.length === 0 ? (
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-indigo-200 bg-indigo-50 p-4 text-xs text-indigo-900 dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-indigo-200 sm:flex-row sm:items-center">
          <div className="flex items-start gap-2.5">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
            <div>
              <p className="font-semibold">
                Campus Geographical Coordinates Not Configured Yet
              </p>
              <p className="mt-0.5">
                Building locations currently use campus zone labels without fabricated
                GPS coordinates. Copy real latitude &amp; longitude values from Google
                Maps and save them via <strong>Admin Console → Campus Locations</strong>{' '}
                (after running additive migration <code className="font-mono">202612270001</code>).
              </p>
            </div>
          </div>
          {isAdmin && (
            <Link
              to="/admin"
              className="shrink-0 rounded-xl bg-indigo-600 px-3.5 py-2 font-semibold text-white hover:bg-indigo-500"
            >
              Configure Coordinates
            </Link>
          )}
        </div>
      ) : (
        verifiedGeoZones.some((z) => !z.isVerifiedCoordinate) && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
            Some campus buildings are marked as unverified coordinates. Only buildings
            explicitly marked verified by an administrator represent confirmed GPS pins.
          </div>
        )
      )}

      {locationMessage && (
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
          {locationMessage}
        </div>
      )}

      {/* Map + Sidebar Grid */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-3 lg:col-span-2">
          <CampusMapView
            zones={zones}
            items={filteredItems}
            selectedZoneName={selectedZone}
            onSelectZone={setSelectedZone}
            userLocation={userLocation}
            resetSignal={resetSignal}
            heightClass="h-[460px] sm:h-[520px]"
          />

          {/* Map Legend */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <span className="h-3 w-3 rounded-full bg-rose-600" />
                Lost Item Reports
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium">
                <span className="h-3 w-3 rounded-full bg-emerald-600" />
                Found Item Reports
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium">
                <span className="rounded border border-slate-300 bg-white px-1.5 py-0.5 text-[10px] font-bold text-slate-800">
                  CODE
                </span>
                Campus Building
              </span>
            </div>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Public markers show general campus buildings only.
            </span>
          </div>

          {/* Campus Building Chips with Google Maps Links */}
          <div className="grid gap-2.5 sm:grid-cols-2">
            {zones.map((zone) => {
              const isSelected = selectedZone === zone.name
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
              const zoneCount = items.filter((i) => i.building === zone.name).length

              return (
                <div
                  key={zone.id || zone.shortCode}
                  className={`flex items-center justify-between gap-2 rounded-2xl border p-3 text-xs transition ${
                    isSelected
                      ? 'border-indigo-500 bg-indigo-50/70 dark:border-indigo-500 dark:bg-indigo-500/10'
                      : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedZone(isSelected ? null : zone.name)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-white">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-indigo-600 dark:text-indigo-400" />
                      <span className="truncate">{zone.name}</span>
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        {zoneCount}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                      {hasGeoCoordinates(zone)
                        ? `${zone.latitude}, ${zone.longitude} (${zone.isVerifiedCoordinate ? 'Verified' : 'Configured'})`
                        : 'Coordinates pending setup'}
                    </p>
                  </button>

                  <div className="flex shrink-0 items-center gap-1">
                    {searchUrl && (
                      <a
                        href={searchUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Open in Google Maps"
                        className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                    {dirUrl && (
                      <a
                        href={dirUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Get Google Maps Directions"
                        className="rounded-lg bg-indigo-600 p-1.5 text-white hover:bg-indigo-500"
                      >
                        <Navigation className="h-3.5 w-3.5" />
                      </a>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Reports Sidebar */}
        <aside className="flex h-[520px] flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
          <div className="border-b border-slate-100 pb-3 dark:border-slate-800">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                {selectedZone || 'All Campus Zones'} ({filteredItems.length})
              </h2>
              {selectedZone && (
                <button
                  type="button"
                  onClick={() => setSelectedZone(null)}
                  className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                >
                  Clear filter
                </button>
              )}
            </div>
            {selectedZoneMeta && (
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {selectedZoneMeta.description}
              </p>
            )}
          </div>

          <div className="mt-3 flex-1 space-y-2.5 overflow-y-auto pr-1">
            {filteredItems.length > 0 ? (
              filteredItems.map((item) => {
                const gmapsUrl = buildGoogleMapsDirectionsUrl({
                  latitude: item.latitude ?? selectedZoneMeta?.latitude,
                  longitude: item.longitude ?? selectedZoneMeta?.longitude,
                  destination: item.building,
                })
                return (
                  <div
                    key={item.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          item.type === 'lost'
                            ? 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300'
                            : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                        }`}
                      >
                        {item.type}
                      </span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        {item.category}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm font-semibold text-slate-900 dark:text-white">
                      {item.title}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {item.building || 'Campus Grounds'}
                    </p>
                    <div className="mt-2.5 flex items-center gap-2">
                      <Link
                        to={`/items/${item.id}`}
                        className="rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-indigo-500"
                      >
                        View Details
                      </Link>
                      {gmapsUrl && (
                        <a
                          href={gmapsUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                        >
                          <Navigation className="h-3 w-3" />
                          Directions
                        </a>
                      )}
                    </div>
                  </div>
                )
              })
            ) : (
              <EmptyState
                icon={MapPin}
                title="No reports in selection"
                description="Try clearing the selected zone or switching between Lost and Found filters."
              />
            )}
          </div>
        </aside>
      </div>
    </div>
  )
}

export default CampusMapPage
