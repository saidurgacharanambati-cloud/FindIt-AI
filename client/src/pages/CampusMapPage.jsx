import { MapPin, Navigation, ZoomIn, ZoomOut } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { CAMPUS_ZONES } from '../constants/campus'
import { fetchItems, fetchLocations } from '../services/api'

function CampusMapPage() {
  const [searchParams] = useSearchParams()
  const [zones, setZones] = useState(CAMPUS_ZONES)
  const [items, setItems] = useState([])
  const [selectedZone, setSelectedZone] = useState(
    () => searchParams.get('building') || null,
  )
  const [selectedItemId, setSelectedItemId] = useState(null)
  const [typeFilter, setTypeFilter] = useState('all')
  const [zoom, setZoom] = useState(1)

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
      if (selectedZone && item.building !== selectedZone) return false
      return true
    })
  }, [items, typeFilter, selectedZone])

  const selectedZoneMeta = useMemo(
    () => zones.find((z) => z.name === selectedZone) || null,
    [zones, selectedZone],
  )

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white sm:text-3xl">
            Interactive Campus Map
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Explore lost and found hotspots across campus buildings and quads.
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

          <div className="ml-1 flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-900 p-1">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(1, Number((z - 0.25).toFixed(2))))}
              className="rounded p-1 text-slate-300 hover:bg-slate-800"
              title="Zoom out"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <span className="px-1.5 text-[11px] font-mono text-slate-300">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.5, Number((z + 0.25).toFixed(2))))}
              className="rounded p-1 text-slate-300 hover:bg-slate-800"
              title="Zoom in"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        {/* Custom Interactive Campus Map */}
        <div className="lg:col-span-2">
          <div className="relative h-[500px] w-full overflow-auto rounded-2xl border border-slate-800 bg-slate-950">
            <div className="sticky left-0 top-0 z-30 flex items-center justify-between border-b border-slate-800/80 bg-slate-950/90 px-4 py-2.5 text-xs text-slate-400 backdrop-blur">
              <span className="inline-flex items-center gap-1.5">
                <Navigation className="h-3.5 w-3.5 text-indigo-400" />
                Click any campus building or item pin to inspect
              </span>
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1 text-[11px] text-rose-300">
                  <span className="h-2 w-2 rounded-full bg-rose-500" />
                  Lost
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] text-emerald-300">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" />
                  Found
                </span>
                {selectedZone && (
                  <button
                    type="button"
                    onClick={() => setSelectedZone(null)}
                    className="rounded-md bg-slate-800 px-2.5 py-1 text-indigo-300 hover:bg-slate-700"
                  >
                    Clear Zone
                  </button>
                )}
              </div>
            </div>

            <div
              className="relative h-[440px] w-full origin-top-left transition-transform duration-200"
              style={{
                transform: `scale(${zoom})`,
                width: `${100 / zoom < 100 ? 100 : 100}%`,
              }}
            >
              {/* Custom Campus Pathways & Quads SVG Layer */}
              <svg
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                className="pointer-events-none absolute inset-0 h-full w-full"
              >
                <defs>
                  <pattern
                    id="campus-grid"
                    width="8"
                    height="8"
                    patternUnits="userSpaceOnUse"
                  >
                    <path
                      d="M 8 0 L 0 0 0 8"
                      fill="none"
                      stroke="rgba(99, 102, 241, 0.1)"
                      strokeWidth="0.25"
                    />
                  </pattern>
                </defs>
                <rect width="100" height="100" fill="url(#campus-grid)" />
                {/* Central Quad */}
                <ellipse
                  cx="50"
                  cy="48"
                  rx="22"
                  ry="16"
                  fill="rgba(16, 185, 129, 0.06)"
                  stroke="rgba(16, 185, 129, 0.18)"
                  strokeWidth="0.4"
                />
                {/* Campus Walkways */}
                <path
                  d="M 18 38 L 46 32 L 72 28 M 30 56 L 50 74 L 74 82 M 46 32 L 30 56 M 72 28 L 76 58 L 50 74 M 24 16 L 46 32"
                  fill="none"
                  stroke="rgba(148, 163, 184, 0.25)"
                  strokeWidth="0.7"
                  strokeDasharray="1.5 1"
                />
              </svg>

              {/* Building Zones */}
              {zones.map((zone) => {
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
                    title={zone.description}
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
                        <span className="ml-1 rounded-full bg-indigo-500/80 px-1.5 py-0.5 text-[10px] text-white">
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

              {/* Individual Item Pins */}
              {filteredItems.map((item) => {
                if (!item.coordinates) return null
                const isActive = selectedItemId === item.id
                return (
                  <Link
                    key={item.id}
                    to={`/items/${item.id}`}
                    onMouseEnter={() => setSelectedItemId(item.id)}
                    onMouseLeave={() => setSelectedItemId(null)}
                    style={{
                      left: `${item.coordinates.x}%`,
                      top: `${item.coordinates.y}%`,
                    }}
                    title={`${item.type.toUpperCase()}: ${item.title}`}
                    className={`absolute z-10 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-slate-950 transition ${
                      item.type === 'lost' ? 'bg-rose-500' : 'bg-emerald-500'
                    } ${isActive ? 'h-4 w-4 scale-125' : 'h-3 w-3'}`}
                  />
                )
              })}
            </div>
          </div>
        </div>

        {/* Zone Items Sidebar */}
        <div className="flex h-[500px] flex-col rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
          <div className="mb-3">
            <h2 className="text-sm font-semibold text-white">
              {selectedZone ? selectedZone : 'All Campus Zones'} (
              {filteredItems.length})
            </h2>
            {selectedZoneMeta && (
              <p className="mt-0.5 text-xs text-slate-400">
                {selectedZoneMeta.description}
              </p>
            )}
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto pr-1">
            {filteredItems.length > 0 ? (
              filteredItems.map((item) => (
                <Link
                  key={item.id}
                  to={`/items/${item.id}`}
                  onMouseEnter={() => setSelectedItemId(item.id)}
                  onMouseLeave={() => setSelectedItemId(null)}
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
