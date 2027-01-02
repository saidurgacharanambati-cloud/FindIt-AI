import {
  ArrowRight,
  Calendar,
  Info,
  Loader2,
  MapPin,
  Navigation,
  Package,
  RefreshCw,
  Sparkles,
} from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import EmptyState from '../components/ui/EmptyState'
import { ListSkeleton } from '../components/ui/Skeleton'
import { useAuth } from '../context/useAuth'
import { useToast } from '../context/useToast'
import {
  fetchAiMatches,
  fetchItems,
  fetchMyAiMatches,
} from '../services/api'
import {
  buildGoogleMapsDirectionsUrl,
  formatDistance,
  hasGeoCoordinates,
  hasRecoveryGeoCoordinates,
} from '../utils/mapHelpers'

function AiMatchesPage() {
  const { user } = useAuth()
  const { pushToast } = useToast()

  const [matches, setMatches] = useState([])
  const [myOpenItems, setMyOpenItems] = useState([])
  const [selectedItemId, setSelectedItemId] = useState('')
  const [loading, setLoading] = useState(true)
  const [scanning, setScanning] = useState(false)

  const loadData = useCallback(async () => {
    const userId = user?.id
    if (!userId) return
    setLoading(true)
    try {
      const [matchesData, itemsData] = await Promise.all([
        fetchMyAiMatches(),
        fetchItems({ reporterId: userId, status: 'open', limit: 50 }),
      ])
      setMatches(matchesData)
      setMyOpenItems(itemsData)
      if (itemsData.length > 0) {
        setSelectedItemId((prev) => prev || itemsData[0].id)
      }
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Unable to Load Matches',
        message: err.response?.data?.error || 'Could not retrieve AI matches.',
      })
    } finally {
      setLoading(false)
    }
  }, [user, pushToast])

  useEffect(() => {
    const userId = user?.id
    if (!userId) return undefined
    let active = true

    Promise.all([
      fetchMyAiMatches(),
      fetchItems({ reporterId: userId, status: 'open', limit: 50 }),
    ])
      .then(([matchesData, itemsData]) => {
        if (!active) return
        setMatches(matchesData)
        setMyOpenItems(itemsData)
        if (itemsData.length > 0) {
          setSelectedItemId((prev) => prev || itemsData[0].id)
        }
      })
      .catch((err) => {
        if (!active) return
        pushToast({
          type: 'error',
          title: 'Unable to Load Matches',
          message: err.response?.data?.error || 'Could not retrieve AI matches.',
        })
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [user, pushToast])

  const handleRunScan = async () => {
    if (!selectedItemId || scanning) return
    setScanning(true)
    try {
      const res = await fetchAiMatches(selectedItemId)
      pushToast({
        type: 'success',
        title: `Scan Complete (${res.source || 'AI'})`,
        message:
          res.matches?.length > 0
            ? `Found ${res.matches.length} potential match(es).`
            : 'No opposite-type matches exceeded the similarity threshold yet.',
      })
      await loadData()
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Scan Unavailable',
        message: err.response?.data?.error || 'AI scan failed or rate-limited.',
      })
    } finally {
      setScanning(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            AI Potential Matches
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Side-by-side comparison of Gemini semantic matches and heuristic fallbacks for your items.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {myOpenItems.length > 0 && (
            <>
              <select
                value={selectedItemId}
                onChange={(e) => setSelectedItemId(e.target.value)}
                aria-label="Select open report to scan"
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                {myOpenItems.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.type.toUpperCase()}: {item.title}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleRunScan}
                disabled={scanning}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                {scanning ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                {scanning ? 'Scanning...' : 'Scan Selected Item'}
              </button>
            </>
          )}

          <button
            type="button"
            onClick={loadData}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
        </div>
      </div>

      {/* Advisory Disclaimer */}
      <div className="flex items-start gap-2.5 rounded-2xl border border-indigo-200 bg-indigo-50 p-4 text-xs text-indigo-900 dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-indigo-200">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
        <p>
          <strong>Advisory Matching Notice:</strong> AI matches are suggestions based on
          reported attributes, location, and keywords—not guaranteed proof of ownership.
          Always inspect details and complete ownership verification before handover.
        </p>
      </div>

      {loading ? (
        <ListSkeleton count={3} />
      ) : matches.length > 0 ? (
        <div className="space-y-5">
          {matches.map((match) => (
            <article
              key={match.id}
              className="rounded-3xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900 sm:p-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-indigo-600 px-3 py-1 text-xs font-bold text-white">
                    {match.matchScore}% Match
                  </span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold capitalize text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    {match.confidence} confidence
                  </span>
                  <span className="rounded-full border border-slate-200 px-2.5 py-0.5 text-[11px] font-medium uppercase text-slate-500 dark:border-slate-700 dark:text-slate-400">
                    Engine: {match.matchSource}
                  </span>
                  {typeof match.distanceMeters === 'number' && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700 dark:bg-blue-500/15 dark:text-blue-300">
                      <MapPin className="h-3 w-3" />
                      {formatDistance(match.distanceMeters)} apart
                    </span>
                  )}
                </div>
                <span className="text-xs text-slate-400">
                  {match.createdAt?.slice(0, 10)}
                </span>
              </div>

              <p className="mt-3 rounded-xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-700 dark:bg-slate-950 dark:text-slate-300">
                <strong>AI Explanation:</strong> {match.reason}
              </p>

              {/* Side-by-side comparison */}
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                {[
                  { label: 'Lost Report', item: match.lostItem, tone: 'rose' },
                  { label: 'Found Report', item: match.foundItem, tone: 'emerald' },
                ].map(({ label, item, tone }) => (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950"
                  >
                    <div className="flex items-start gap-3">
                      <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-slate-200 dark:bg-slate-800">
                        {item.imageUrl ? (
                          <img
                            src={item.imageUrl}
                            alt={item.title}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-slate-400">
                            <Package className="h-6 w-6" />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <span
                          className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                            tone === 'rose'
                              ? 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300'
                              : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                          }`}
                        >
                          {label}
                        </span>
                        <h3 className="mt-1 truncate text-sm font-bold text-slate-900 dark:text-white">
                          {item.title}
                        </h3>
                        <p className="mt-1 line-clamp-2 text-xs text-slate-600 dark:text-slate-400">
                          {item.description}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 pt-3 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
                      <div className="flex flex-wrap items-center gap-3">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3 w-3 text-indigo-500" />
                          {item.locationDescription ||
                            item.locationName ||
                            item.building ||
                            (item.isApproximateLocation ? 'Approximate area' : 'Campus')}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          {item.eventDate}
                        </span>
                      </div>

                      <div className="flex items-center gap-2.5">
                        {item.exactLocationAuthorized &&
                          (hasRecoveryGeoCoordinates(item) || hasGeoCoordinates(item)) && (
                            <a
                              href={buildGoogleMapsDirectionsUrl({
                                latitude: hasRecoveryGeoCoordinates(item)
                                  ? item.recoveryLatitude
                                  : item.latitude,
                                longitude: hasRecoveryGeoCoordinates(item)
                                  ? item.recoveryLongitude
                                  : item.longitude,
                                travelMode: 'walking',
                              })}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-semibold text-emerald-600 hover:underline dark:text-emerald-400"
                            >
                              <Navigation className="h-3 w-3" />
                              Navigate
                            </a>
                          )}
                        <Link
                          to={`/items/${item.id}`}
                          className="inline-flex items-center gap-1 font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                        >
                          Inspect / Claim
                          <ArrowRight className="h-3 w-3" />
                        </Link>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </article>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={Sparkles}
          title="No AI matches persisted yet"
          description="Publish an item report or select one of your open reports above to scan against campus listings."
          action={
            <Link
              to="/report"
              className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
            >
              Report an Item
            </Link>
          }
        />
      )}
    </div>
  )
}

export default AiMatchesPage
