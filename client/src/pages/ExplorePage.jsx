import { LayoutGrid, List, RefreshCw, Search, SlidersHorizontal } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import ConfigNotice from '../components/ConfigNotice'
import ItemCard from '../components/ItemCard'
import EmptyState from '../components/ui/EmptyState'
import { CardSkeleton } from '../components/ui/Skeleton'
import { CAMPUS_ZONES, ITEM_CATEGORIES } from '../constants/campus'
import { fetchItems, fetchLocations } from '../services/api'

const PAGE_SIZE = 9

function ExplorePage() {
  const [items, setItems] = useState([])
  const [locations, setLocations] = useState(CAMPUS_ZONES)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [type, setType] = useState('all')
  const [category, setCategory] = useState('All')
  const [building, setBuilding] = useState('All')
  const [status, setStatus] = useState('open')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [sort, setSort] = useState('newest')
  const [search, setSearch] = useState('')
  const [viewMode, setViewMode] = useState('grid')
  const [page, setPage] = useState(1)

  useEffect(() => {
    fetchLocations()
      .then((list) => {
        if (list.length > 0) setLocations(list)
      })
      .catch(() => {})
  }, [])

  const loadItems = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const params = { limit: 100 }
      if (type !== 'all') params.type = type
      if (category !== 'All') params.category = category
      if (building !== 'All') params.building = building
      if (status !== 'all') params.status = status
      if (dateFrom) params.dateFrom = dateFrom
      if (dateTo) params.dateTo = dateTo
      if (sort === 'oldest') params.sort = 'oldest'
      if (search.trim()) params.search = search.trim()

      const data = await fetchItems(params)
      setItems(data)
      setPage(1)
    } catch (err) {
      setError(
        err.response?.data?.error ||
          'Unable to load items. Verify the backend server and Supabase configuration.',
      )
      setItems([])
    } finally {
      setLoading(false)
    }
  }, [type, category, building, status, dateFrom, dateTo, sort, search])

  useEffect(() => {
    const timer = setTimeout(loadItems, 200)
    return () => clearTimeout(timer)
  }, [loadItems])

  const sortedItems = useMemo(() => {
    const list = [...items]
    if (sort === 'title') {
      list.sort((a, b) => a.title.localeCompare(b.title))
    }
    return list
  }, [items, sort])

  const totalPages = Math.max(1, Math.ceil(sortedItems.length / PAGE_SIZE))
  const pagedItems = sortedItems.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  const clearFilters = () => {
    setType('all')
    setCategory('All')
    setBuilding('All')
    setStatus('open')
    setDateFrom('')
    setDateTo('')
    setSort('newest')
    setSearch('')
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Explore Campus Reports
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Search verified public listings by keyword, category, building, or date.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Grid view"
              className={`rounded-lg p-1.5 ${
                viewMode === 'grid'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-500 hover:text-slate-900 dark:text-slate-400'
              }`}
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-label="List view"
              className={`rounded-lg p-1.5 ${
                viewMode === 'list'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-500 hover:text-slate-900 dark:text-slate-400'
              }`}
            >
              <List className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={loadItems}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Type Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { value: 'all', label: 'All Reports' },
          { value: 'lost', label: 'Lost Items' },
          { value: 'found', label: 'Found Items' },
        ].map((tab) => (
          <button
            key={tab.value}
            type="button"
            onClick={() => setType(tab.value)}
            className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
              type === tab.value
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Search & Filters */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
        <div className="grid gap-3 md:grid-cols-6">
          <div className="relative md:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search items, brands, colors, tags..."
              className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-label="Filter by category"
            className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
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
            aria-label="Filter by campus location"
            className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          >
            <option value="All">All Locations</option>
            {locations.map((zone) => (
              <option key={zone.shortCode || zone.name} value={zone.name}>
                {zone.name}
              </option>
            ))}
          </select>

          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            aria-label="Filter by status"
            className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          >
            <option value="open">Open Only</option>
            <option value="matched">Matched Only</option>
            <option value="resolved">Recovered Only</option>
            <option value="all">All Statuses</option>
          </select>

          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            aria-label="Sort items"
            className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          >
            <option value="newest">Newest First</option>
            <option value="oldest">Oldest First</option>
            <option value="title">Title (A–Z)</option>
          </select>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-400">
            <span className="inline-flex items-center gap-1 font-medium">
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Date range:
            </span>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              aria-label="Date from"
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
            />
            <span>to</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              aria-label="Date to"
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
            />
          </div>

          <button
            type="button"
            onClick={clearFilters}
            className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
          >
            Reset filters
          </button>
        </div>
      </div>

      {error && <ConfigNotice title="Unable to Load Items" message={error} />}

      {loading ? (
        <CardSkeleton count={6} />
      ) : pagedItems.length > 0 ? (
        <>
          <div
            className={
              viewMode === 'list'
                ? 'space-y-4'
                : 'grid gap-5 sm:grid-cols-2 lg:grid-cols-3'
            }
          >
            {pagedItems.map((item) => (
              <ItemCard key={item.id} item={item} viewMode={viewMode} />
            ))}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-slate-200 pt-4 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
              <span>
                Page {page} of {totalPages} ({sortedItems.length} reports)
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-semibold disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-semibold disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </>
      ) : (
        !error && (
          <EmptyState
            icon={Search}
            title="No reports matched your filters"
            description="Try broadening your search keywords, changing the date range, or clearing location filters."
            action={
              <button
                type="button"
                onClick={clearFilters}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
              >
                Reset all filters
              </button>
            }
          />
        )
      )}
    </div>
  )
}

export default ExplorePage
