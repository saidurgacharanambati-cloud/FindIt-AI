import { Filter, RefreshCw, Search } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import ConfigNotice from '../components/ConfigNotice'
import ItemCard from '../components/ItemCard'
import { CAMPUS_ZONES, ITEM_CATEGORIES } from '../constants/campus'
import { fetchItems } from '../services/api'

function ExplorePage() {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [type, setType] = useState('all')
  const [category, setCategory] = useState('All')
  const [building, setBuilding] = useState('All')
  const [status, setStatus] = useState('open')
  const [search, setSearch] = useState('')

  const loadItems = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const params = {}
      if (type !== 'all') params.type = type
      if (category !== 'All') params.category = category
      if (building !== 'All') params.building = building
      if (status !== 'all') params.status = status
      if (search.trim()) params.search = search.trim()

      const data = await fetchItems(params)
      setItems(data)
    } catch (err) {
      setError(
        err.response?.data?.error ||
          'Unable to load items. Make sure the backend server and Firebase Firestore are configured.',
      )
      setItems([])
    } finally {
      setLoading(false)
    }
  }, [type, category, building, status, search])

  useEffect(() => {
    const timer = setTimeout(loadItems, 200)
    return () => clearTimeout(timer)
  }, [loadItems])

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white sm:text-3xl">
            Explore Lost &amp; Found
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Search across campus reports by keyword, category, or building.
          </p>
        </div>

        <button
          type="button"
          onClick={loadItems}
          className="inline-flex items-center gap-2 self-start rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Filters */}
      <div className="mt-6 rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
        <div className="grid gap-3 md:grid-cols-5">
          <div className="relative md:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search items, brands, colors, tags..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 py-2.5 pl-9 pr-3 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
          >
            <option value="All">All Categories</option>
            {ITEM_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            value={building}
            onChange={(e) => setBuilding(e.target.value)}
            className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
          >
            <option value="All">All Campus Zones</option>
            {CAMPUS_ZONES.map((zone) => (
              <option key={zone.name} value={zone.name}>
                {zone.name}
              </option>
            ))}
          </select>

          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
          >
            <option value="open">Open Items</option>
            <option value="resolved">Resolved Items</option>
            <option value="all">All Statuses</option>
          </select>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 text-xs text-slate-400">
            <Filter className="h-3.5 w-3.5" />
            Type:
          </span>
          {[
            { value: 'all', label: 'All Reports' },
            { value: 'lost', label: 'Lost Only' },
            { value: 'found', label: 'Found Only' },
          ].map((tab) => (
            <button
              key={tab.value}
              type="button"
              onClick={() => setType(tab.value)}
              className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
                type === tab.value
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="mt-6">
          <ConfigNotice title="Backend or Firestore Unavailable" message={error} />
        </div>
      )}

      {loading ? (
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div
              key={n}
              className="h-72 animate-pulse rounded-2xl border border-slate-800 bg-slate-900/60"
            />
          ))}
        </div>
      ) : items.length > 0 ? (
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <ItemCard key={item.id} item={item} />
          ))}
        </div>
      ) : (
        !error && (
          <div className="mt-8 rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-12 text-center text-sm text-slate-400">
            No items matched your current filters.
          </div>
        )
      )}
    </div>
  )
}

export default ExplorePage
