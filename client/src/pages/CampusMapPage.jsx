import { Layers, MapPin, Navigation } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import ConfigNotice from '../components/ConfigNotice'
import { CAMPUS_ZONES, DEFAULT_CAMPUS_CENTER } from '../constants/campus'
import { fetchItems } from '../services/api'

function loadGoogleMapsScript(apiKey) {
  return new Promise((resolve, reject) => {
    if (window.google?.maps) {
      resolve(window.google.maps)
      return
    }

    const existing = document.getElementById('google-maps-sdk')
    if (existing) {
      existing.addEventListener('load', () => resolve(window.google?.maps))
      existing.addEventListener('error', reject)
      return
    }

    const script = document.createElement('script')
    script.id = 'google-maps-sdk'
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}`
    script.async = true
    script.defer = true
    script.onload = () => resolve(window.google?.maps)
    script.onerror = reject
    document.head.appendChild(script)
  })
}

function CampusMapPage() {
  const mapsApiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || ''
  const hasGoogleMapsKey = Boolean(mapsApiKey && !mapsApiKey.startsWith('your_'))

  const [searchParams] = useSearchParams()
  const [items, setItems] = useState([])
  const [selectedZone, setSelectedZone] = useState(() => searchParams.get('building') || null)
  const [typeFilter, setTypeFilter] = useState('all')
  const [mapMode, setMapMode] = useState(hasGoogleMapsKey ? 'google' : 'zone')
  const [mapsError, setMapsError] = useState('')
  const mapContainerRef = useRef(null)

  useEffect(() => {
    fetchItems({ status: 'open', limit: 100 })
      .then(setItems)
      .catch(() => setItems([]))
  }, [])

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (typeFilter !== 'all' && item.type !== typeFilter) return false
      if (selectedZone && item.building !== selectedZone) return false
      return true
    })
  }, [items, typeFilter, selectedZone])

  useEffect(() => {
    if (mapMode !== 'google' || !hasGoogleMapsKey || !mapContainerRef.current) {
      return undefined
    }

    let cancelled = false
    loadGoogleMapsScript(mapsApiKey)
      .then((maps) => {
        if (cancelled || !maps || !mapContainerRef.current) return

        const map = new maps.Map(mapContainerRef.current, {
          center: DEFAULT_CAMPUS_CENTER,
          zoom: 16,
          mapTypeControl: false,
          streetViewControl: false,
        })

        filteredItems.forEach((item) => {
          const zone = CAMPUS_ZONES.find((z) => z.name === item.building)
          const position = item.coordinates || (zone ? { lat: zone.lat, lng: zone.lng } : null)
          if (!position) return

          const marker = new maps.Marker({
            position,
            map,
            title: item.title,
            icon: {
              path: maps.SymbolPath.CIRCLE,
              scale: 9,
              fillColor: item.type === 'lost' ? '#f43f5e' : '#10b981',
              fillOpacity: 0.95,
              strokeColor: '#0f172a',
              strokeWeight: 2,
            },
          })

          const infoWindow = new maps.InfoWindow({
            content: `<div style="color:#0f172a;font-family:sans-serif;padding:4px">
              <strong>${item.type.toUpperCase()}: ${item.title}</strong><br/>
              <span>${item.building || item.locationName || 'Campus'}</span>
            </div>`,
          })

          marker.addListener('click', () => {
            infoWindow.open(map, marker)
          })
        })
      })
      .catch(() => {
        if (!cancelled) {
          setMapsError('Failed to load Google Maps script. Falling back to Campus Zone Map.')
          setMapMode('zone')
        }
      })

    return () => {
      cancelled = true
    }
  }, [mapMode, hasGoogleMapsKey, mapsApiKey, filteredItems])

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white sm:text-3xl">
            Campus Lost &amp; Found Map
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Visualize active lost and found hotspots across campus buildings.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {['all', 'lost', 'found'].map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setTypeFilter(value)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition ${
                typeFilter === value
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {value}
            </button>
          ))}

          {hasGoogleMapsKey && (
            <button
              type="button"
              onClick={() => setMapMode(mapMode === 'google' ? 'zone' : 'google')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
            >
              <Layers className="h-3.5 w-3.5" />
              {mapMode === 'google' ? 'Zone Schematic' : 'Google Maps'}
            </button>
          )}
        </div>
      </div>

      {!hasGoogleMapsKey && (
        <div className="mt-5">
          <ConfigNotice
            title="Google Maps Key Optional Fallback Active"
            message="Add VITE_GOOGLE_MAPS_API_KEY in client/.env to render live Google Maps tiles. Using the interactive Campus Zone Schematic below."
          />
        </div>
      )}

      {mapsError && (
        <div className="mt-4">
          <ConfigNotice title="Google Maps Notice" message={mapsError} />
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          {mapMode === 'google' && hasGoogleMapsKey ? (
            <div
              ref={mapContainerRef}
              className="h-[480px] w-full rounded-2xl border border-slate-800 bg-slate-900"
            />
          ) : (
            <div className="relative h-[480px] w-full overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 p-6">
              <div
                className="pointer-events-none absolute inset-0 opacity-20"
                style={{
                  backgroundImage:
                    'radial-gradient(#4f46e5 1px, transparent 1px)',
                  backgroundSize: '28px 28px',
                }}
              />
              <div className="relative z-10 flex items-center justify-between text-xs text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <Navigation className="h-3.5 w-3.5 text-indigo-400" />
                  Click a campus zone to filter reports
                </span>
                {selectedZone && (
                  <button
                    type="button"
                    onClick={() => setSelectedZone(null)}
                    className="rounded-md bg-slate-800 px-2.5 py-1 text-indigo-300 hover:bg-slate-700"
                  >
                    Clear Zone Filter
                  </button>
                )}
              </div>

              {CAMPUS_ZONES.map((zone) => {
                const zoneItems = items.filter(
                  (item) =>
                    item.building === zone.name &&
                    (typeFilter === 'all' || item.type === typeFilter),
                )
                const isSelected = selectedZone === zone.name

                return (
                  <button
                    key={zone.name}
                    type="button"
                    onClick={() =>
                      setSelectedZone(isSelected ? null : zone.name)
                    }
                    style={{
                      left: `${zone.gridX}%`,
                      top: `${zone.gridY}%`,
                    }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-xl border px-3 py-2 text-left transition ${
                      isSelected
                        ? 'z-20 border-indigo-400 bg-indigo-600 text-white shadow-lg shadow-indigo-500/30'
                        : 'border-slate-700 bg-slate-900/90 text-slate-200 hover:border-indigo-500/60'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-bold">
                      <MapPin className="h-3.5 w-3.5 text-indigo-300" />
                      {zone.shortCode}
                      {zoneItems.length > 0 && (
                        <span className="ml-1 rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] text-white">
                          {zoneItems.length}
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 hidden text-[11px] text-slate-300 sm:block">
                      {zone.name}
                    </div>
                  </button>
                )
              })}
            </div>
          )}
        </div>

        {/* Zone Items Sidebar */}
        <div className="flex h-[480px] flex-col rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">
              {selectedZone ? selectedZone : 'All Campus Zones'} (
              {filteredItems.length})
            </h2>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto pr-1">
            {filteredItems.length > 0 ? (
              filteredItems.map((item) => (
                <Link
                  key={item.id}
                  to={`/items/${item.id}`}
                  className="block rounded-xl border border-slate-800 bg-slate-950/70 p-3 transition hover:border-indigo-500/50"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                        item.type === 'lost'
                          ? 'bg-rose-500/20 text-rose-300'
                          : 'bg-emerald-500/20 text-emerald-300'
                      }`}
                    >
                      {item.type}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {item.category}
                    </span>
                  </div>
                  <p className="mt-1.5 font-medium text-white">{item.title}</p>
                  <p className="mt-0.5 text-xs text-slate-400">
                    {item.locationName || item.building || 'Campus Grounds'}
                  </p>
                </Link>
              ))
            ) : (
              <div className="flex h-full items-center justify-center text-center text-xs text-slate-500">
                No active reports in this selection.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export default CampusMapPage
