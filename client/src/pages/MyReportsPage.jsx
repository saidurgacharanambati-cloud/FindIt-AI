import {
  CheckCircle2,
  ExternalLink,
  FolderKanban,
  MapPin,
  Navigation,
  Package,
  Pencil,
  PlusCircle,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import ConfirmDialog from '../components/ui/ConfirmDialog'
import EmptyState from '../components/ui/EmptyState'
import { ListSkeleton } from '../components/ui/Skeleton'
import { useAuth } from '../context/useAuth'
import { useToast } from '../context/useToast'
import {
  deleteItem,
  fetchItems,
  fetchMyAiMatches,
  updateItem,
} from '../services/api'
import {
  buildGoogleMapsDirectionsUrl,
  hasGeoCoordinates,
  hasRecoveryGeoCoordinates,
} from '../utils/mapHelpers'

function MyReportsPage() {
  const { user } = useAuth()
  const { pushToast } = useToast()

  const [tab, setTab] = useState('all')
  const [items, setItems] = useState([])
  const [matches, setMatches] = useState([])
  const [loading, setLoading] = useState(true)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    const userId = user?.id
    if (!userId) return undefined
    let active = true

    Promise.all([
      fetchItems({ reporterId: userId, limit: 100 }),
      fetchMyAiMatches().catch(() => []),
    ])
      .then(([itemsList, matchesList]) => {
        if (!active) return
        setItems(itemsList)
        setMatches(matchesList)
      })
      .catch((err) => {
        if (!active) return
        pushToast({
          type: 'error',
          title: 'Load Failed',
          message: err.response?.data?.error || 'Unable to load your reports.',
        })
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [user, pushToast])

  const matchCounts = matches.reduce((acc, m) => {
    if (m.lostItem?.id) acc[m.lostItem.id] = (acc[m.lostItem.id] || 0) + 1
    if (m.foundItem?.id) acc[m.foundItem.id] = (acc[m.foundItem.id] || 0) + 1
    return acc
  }, {})

  const filtered = items.filter((item) => {
    if (tab === 'lost') return item.type === 'lost'
    if (tab === 'found') return item.type === 'found'
    if (tab === 'resolved') return item.status === 'resolved'
    return true
  })

  const handleToggleStatus = async (item) => {
    const nextStatus = item.status === 'resolved' ? 'open' : 'resolved'
    try {
      const updated = await updateItem(item.id, { status: nextStatus })
      setItems((prev) => prev.map((entry) => (entry.id === item.id ? updated : entry)))
      pushToast({
        type: 'success',
        title: nextStatus === 'resolved' ? 'Marked Recovered' : 'Report Reopened',
        message: `"${item.title}" is now ${nextStatus}.`,
      })
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Update Failed',
        message: err.response?.data?.error || 'Could not update report status.',
      })
    }
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await deleteItem(deleteTarget.id)
      setItems((prev) => prev.filter((i) => i.id !== deleteTarget.id))
      pushToast({
        type: 'success',
        title: 'Report Deleted',
        message: `"${deleteTarget.title}" and its attached photos were deleted.`,
      })
      setDeleteTarget(null)
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Delete Failed',
        message: err.response?.data?.error || 'Unable to delete report.',
      })
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            My Reports
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Manage the lost and found listings you have submitted across campus.
          </p>
        </div>

        <Link
          to="/report"
          className="inline-flex items-center gap-2 self-start rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-indigo-500 sm:text-sm"
        >
          <PlusCircle className="h-4 w-4" />
          New Report
        </Link>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'all', label: `All (${items.length})` },
          { id: 'lost', label: `Lost (${items.filter((i) => i.type === 'lost').length})` },
          { id: 'found', label: `Found (${items.filter((i) => i.type === 'found').length})` },
          {
            id: 'resolved',
            label: `Recovered (${items.filter((i) => i.status === 'resolved').length})`,
          },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
              tab === t.id
                ? 'bg-indigo-600 text-white'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <ListSkeleton count={4} />
      ) : filtered.length > 0 ? (
        <div className="space-y-3">
          {filtered.map((item) => {
            const matchCount = matchCounts[item.id] || 0
            return (
              <div
                key={item.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center"
              >
                <div className="flex min-w-0 items-start gap-4">
                  <div className="h-20 w-24 shrink-0 overflow-hidden rounded-xl bg-slate-100 dark:bg-slate-950">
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

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                          item.type === 'lost'
                            ? 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300'
                            : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                        }`}
                      >
                        {item.type}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium capitalize text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        {item.status}
                      </span>
                      {matchCount > 0 && (
                        <Link
                          to="/ai-matches"
                          className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-500/15 dark:text-indigo-300"
                        >
                          <Sparkles className="h-3 w-3" />
                          {matchCount} match{matchCount === 1 ? '' : 'es'}
                        </Link>
                      )}
                    </div>

                    <h2 className="mt-1.5 truncate text-base font-bold text-slate-900 dark:text-white">
                      {item.title}
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {item.category} • Created {item.createdAt?.slice(0, 10)}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 text-indigo-500" />
                        {item.locationDescription ||
                          item.locationName ||
                          item.building ||
                          'Saved Report'}
                        {hasGeoCoordinates(item)
                          ? ` (${item.latitude}, ${item.longitude})`
                          : ''}
                      </span>
                      {item.type === 'found' &&
                        item.recoveryLocationStatus === 'moved_to_safe_location' && (
                          <span className="font-medium text-purple-600 dark:text-purple-400">
                            Recovery:{' '}
                            {item.recoveryLocationDescription ||
                              (hasRecoveryGeoCoordinates(item)
                                ? `${item.recoveryLatitude}, ${item.recoveryLongitude}`
                                : 'Safe spot')}
                          </span>
                        )}
                      {item.type === 'found' &&
                        item.recoveryLocationStatus === 'handed_over' && (
                          <span className="font-medium text-emerald-600 dark:text-emerald-400">
                            Handed over to owner
                          </span>
                        )}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {item.recoveryLocationStatus !== 'handed_over' &&
                    (hasRecoveryGeoCoordinates(item) ||
                      (item.recoveryLocationStatus !== 'moved_to_safe_location' &&
                        hasGeoCoordinates(item))) && (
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
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-indigo-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-indigo-400"
                      >
                        <Navigation className="h-3.5 w-3.5" />
                        Get Directions in Google Maps
                      </a>
                    )}
                  <Link
                    to={`/items/${item.id}`}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    View
                  </Link>
                  <Link
                    to={`/items/${item.id}?edit=1`}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleToggleStatus(item)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-white ${
                      item.status === 'resolved'
                        ? 'bg-amber-600 hover:bg-amber-500'
                        : 'bg-emerald-600 hover:bg-emerald-500'
                    }`}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {item.status === 'resolved' ? 'Reopen' : 'Mark Recovered'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(item)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      ) : (
        <EmptyState
          icon={FolderKanban}
          title="No reports in this category"
          description="Create a new lost or found report to see it tracked here."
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

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Campus Report"
        message={`Are you sure you want to permanently delete "${deleteTarget?.title || ''}"? This removes the listing and its stored photos.`}
        confirmLabel="Delete Report"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  )
}

export default MyReportsPage
