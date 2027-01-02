import {
  Activity,
  BarChart3,
  Check,
  CheckCircle2,
  ClipboardList,
  FolderKanban,
  RefreshCw,
  Shield,
  Trash2,
  Users,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import ConfigNotice from '../components/ConfigNotice'
import ConfirmDialog from '../components/ui/ConfirmDialog'
import EmptyState from '../components/ui/EmptyState'
import { ListSkeleton, StatSkeleton } from '../components/ui/Skeleton'
import { useAuth } from '../context/useAuth'
import { useToast } from '../context/useToast'
import {
  deleteItem,
  fetchAdminOverview,
  fetchItems,
  reviewClaim,
  updateAdminUserRole,
  updateItem,
} from '../services/api'

function AdminDashboardPage() {
  const { user: currentUser } = useAuth()
  const { pushToast } = useToast()

  const [tab, setTab] = useState('overview')
  const [overview, setOverview] = useState(null)
  const [allItems, setAllItems] = useState([])
  const [itemSearch, setItemSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [confirmState, setConfirmState] = useState(null)
  const [processingConfirm, setProcessingConfirm] = useState(false)

  const loadAdminData = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [overviewRes, itemsRes] = await Promise.all([
        fetchAdminOverview(),
        fetchItems({ status: 'all', limit: 100 }),
      ])
      setOverview(overviewRes)
      setAllItems(itemsRes)
    } catch (err) {
      setError(err.response?.data?.error || 'Unable to load administrator data.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    Promise.all([
      fetchAdminOverview(),
      fetchItems({ status: 'all', limit: 100 }),
    ])
      .then(([overviewRes, itemsRes]) => {
        if (!active) return
        setOverview(overviewRes)
        setAllItems(itemsRes)
        setError('')
      })
      .catch((err) => {
        if (!active) return
        setError(err.response?.data?.error || 'Unable to load administrator data.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  const handleConfirmAction = async () => {
    if (!confirmState) return
    setProcessingConfirm(true)
    try {
      if (confirmState.type === 'role') {
        await updateAdminUserRole(confirmState.user.id, confirmState.nextRole)
        pushToast({
          type: 'success',
          title: 'Role Updated',
          message: `${confirmState.user.name} is now ${confirmState.nextRole}.`,
        })
      } else if (confirmState.type === 'deleteItem') {
        await deleteItem(confirmState.item.id)
        pushToast({
          type: 'success',
          title: 'Listing Removed',
          message: `"${confirmState.item.title}" deleted by moderator.`,
        })
      } else if (confirmState.type === 'reviewClaim') {
        await reviewClaim(confirmState.claim.id, { status: confirmState.status })
        pushToast({
          type: 'success',
          title: `Claim ${confirmState.status}`,
          message: `Moderation action recorded for "${confirmState.claim.itemTitle}".`,
        })
      }
      setConfirmState(null)
      await loadAdminData()
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Action Failed',
        message: err.response?.data?.error || 'Operation could not be completed.',
      })
    } finally {
      setProcessingConfirm(false)
    }
  }

  const handleToggleItemStatus = async (item) => {
    const nextStatus = item.status === 'resolved' ? 'open' : 'resolved'
    try {
      await updateItem(item.id, { status: nextStatus })
      await loadAdminData()
      pushToast({
        type: 'success',
        title: 'Status Updated',
        message: `"${item.title}" marked ${nextStatus}.`,
      })
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Update Failed',
        message: err.response?.data?.error || 'Unable to update listing.',
      })
    }
  }

  const tabs = [
    { id: 'overview', label: 'Overview & Logs', icon: BarChart3 },
    { id: 'users', label: `Users (${overview?.users?.length || 0})`, icon: Users },
    { id: 'reports', label: `Reports (${allItems.length})`, icon: FolderKanban },
    { id: 'claims', label: `Claims (${overview?.claims?.length || 0})`, icon: ClipboardList },
    { id: 'recoveries', label: `Recoveries (${overview?.recoveries?.length || 0})`, icon: CheckCircle2 },
  ]

  const filteredReports = allItems.filter((item) => {
    if (!itemSearch.trim()) return true
    const q = itemSearch.toLowerCase()
    return (
      item.title.toLowerCase().includes(q) ||
      item.building?.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q)
    )
  })

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-0.5 text-xs font-bold text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
            <Shield className="h-3.5 w-3.5" />
            Administrator Console
          </span>
          <h1 className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            Platform Governance &amp; Analytics
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Manage users, moderate reports and claims, and audit recoveries.
          </p>
        </div>

        <button
          type="button"
          onClick={loadAdminData}
          className="inline-flex items-center gap-2 self-start rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {error && <ConfigNotice title="Admin Fetch Error" message={error} />}

      {loading ? (
        <>
          <StatSkeleton count={5} />
          <ListSkeleton count={3} />
        </>
      ) : overview && (
        <>
          {/* Metrics */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {[
              { label: 'Registered Users', value: overview.metrics.users },
              { label: 'Lost Reports', value: overview.metrics.lostItems },
              { label: 'Found Reports', value: overview.metrics.foundItems },
              { label: 'Pending Claims', value: overview.metrics.pendingClaims },
              { label: 'Verified Recoveries', value: overview.metrics.recoveries },
            ].map((m) => (
              <div
                key={m.label}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900"
              >
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {m.label}
                </p>
                <p className="mt-1.5 text-2xl font-extrabold text-slate-900 dark:text-white">
                  {m.value}
                </p>
              </div>
            ))}
          </div>

          {/* Admin Navigation Tabs */}
          <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
            {tabs.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                  tab === id
                    ? 'bg-indigo-600 text-white'
                    : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}
          </div>

          {/* Tab 1: Overview Analytics & Activity Logs */}
          {tab === 'overview' && (
            <div className="grid gap-6 lg:grid-cols-2">
              <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                  <BarChart3 className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                  Reports by Category
                </h2>
                <div className="mt-4 space-y-3">
                  {overview.categoryBreakdown.map((cat) => {
                    const maxTotal = Math.max(
                      1,
                      ...overview.categoryBreakdown.map((c) => c.total),
                    )
                    const widthPct = Math.round((cat.total / maxTotal) * 100)
                    return (
                      <div key={cat.category} className="space-y-1 text-xs">
                        <div className="flex justify-between text-slate-700 dark:text-slate-300">
                          <span className="font-medium">{cat.category}</span>
                          <span>
                            {cat.lost} lost • {cat.found} found
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                          <div
                            className="h-full rounded-full bg-indigo-600 dark:bg-indigo-400"
                            style={{ width: `${widthPct}%` }}
                          />
                        </div>
                      </div>
                    )
                  })}
                </div>
              </section>

              <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                  <Activity className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                  Administrator Activity Logs
                </h2>
                <div className="mt-4 max-h-80 space-y-2 overflow-y-auto pr-1 text-xs">
                  {overview.activityLogs.length > 0 ? (
                    overview.activityLogs.map((log) => (
                      <div
                        key={log.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50 px-3 py-2.5 dark:border-slate-800 dark:bg-slate-950"
                      >
                        <div>
                          <strong className="text-amber-700 dark:text-amber-300">
                            {log.action}
                          </strong>{' '}
                          <span className="text-slate-600 dark:text-slate-300">
                            on {log.target_table} by {log.adminName}
                          </span>
                        </div>
                        <span className="text-slate-400">
                          {log.created_at?.slice(0, 16).replace('T', ' ')}
                        </span>
                      </div>
                    ))
                  ) : (
                    <p className="text-slate-500 dark:text-slate-400">
                      No moderation events recorded yet.
                    </p>
                  )}
                </div>
              </section>
            </div>
          )}

          {/* Tab 2: User Management */}
          {tab === 'users' && (
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                    <tr>
                      <th className="px-4 py-3 font-semibold">User</th>
                      <th className="px-4 py-3 font-semibold">Email</th>
                      <th className="px-4 py-3 font-semibold">Role</th>
                      <th className="px-4 py-3 font-semibold">Joined</th>
                      <th className="px-4 py-3 text-right font-semibold">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {overview.users.map((u) => {
                      const isSelf = u.id === currentUser?.id
                      const nextRole = u.role === 'admin' ? 'student' : 'admin'
                      return (
                        <tr key={u.id}>
                          <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">
                            {u.name}
                          </td>
                          <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                            {u.email}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold capitalize ${
                                u.role === 'admin'
                                  ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                                  : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                              }`}
                            >
                              {u.role}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-slate-500">
                            {u.createdAt?.slice(0, 10)}
                          </td>
                          <td className="px-4 py-3 text-right">
                            {isSelf ? (
                              <span className="text-slate-400">Current Admin</span>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmState({ type: 'role', user: u, nextRole })
                                }
                                className="rounded-lg border border-slate-200 px-3 py-1 font-semibold text-indigo-600 hover:bg-indigo-50 dark:border-slate-700 dark:text-indigo-400 dark:hover:bg-slate-800"
                              >
                                Make {nextRole}
                              </button>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Tab 3: All Reports Moderation */}
          {tab === 'reports' && (
            <div className="space-y-4">
              <input
                type="text"
                value={itemSearch}
                onChange={(e) => setItemSearch(e.target.value)}
                placeholder="Filter reports by title, category, or building..."
                className="w-full max-w-md rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
              <div className="space-y-2.5">
                {filteredReports.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-[11px]">
                        <span
                          className={`rounded-full px-2 py-0.5 font-bold uppercase ${
                            item.type === 'lost'
                              ? 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300'
                              : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                          }`}
                        >
                          {item.type}
                        </span>
                        <span className="rounded bg-slate-100 px-2 py-0.5 capitalize text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          {item.status}
                        </span>
                        <span className="text-slate-400">
                          by {item.reporterName} •{' '}
                          {item.locationDescription || item.locationName || item.building || 'GPS Pin'}
                          {item.latitude != null ? ` (${item.latitude}, ${item.longitude})` : ''}
                          {item.type === 'found' && item.recoveryLocationStatus === 'moved_to_safe_location'
                            ? ' • Recovery spot set'
                            : ''}
                        </span>
                      </div>
                      <p className="mt-1 font-bold text-slate-900 dark:text-white">
                        {item.title}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        to={`/items/${item.id}`}
                        className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                      >
                        Inspect
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleToggleItemStatus(item)}
                        className="rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
                      >
                        {item.status === 'resolved' ? 'Reopen' : 'Mark Resolved'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmState({ type: 'deleteItem', item })
                        }
                        className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Tab 4: Claim Moderation */}
          {tab === 'claims' && (
            <div className="space-y-3">
              {overview.claims.length > 0 ? (
                overview.claims.map((c) => (
                  <div
                    key={c.id}
                    className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center"
                  >
                    <div>
                      <div className="flex items-center gap-2 text-xs">
                        <Link
                          to={`/items/${c.itemId}`}
                          className="font-bold text-indigo-600 hover:underline dark:text-indigo-400"
                        >
                          {c.itemTitle}
                        </Link>
                        <span className="rounded bg-slate-100 px-2 py-0.5 capitalize text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          {c.status}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        Holder: {c.ownerName} • Claimant: {c.claimantName}
                      </p>
                      {c.message && (
                        <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                          {c.message}
                        </p>
                      )}
                    </div>

                    {c.status === 'pending' && (
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmState({
                              type: 'reviewClaim',
                              claim: c,
                              status: 'approved',
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                        >
                          <Check className="h-3.5 w-3.5" />
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmState({
                              type: 'reviewClaim',
                              claim: c,
                              status: 'rejected',
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-xl border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 dark:border-rose-500/30 dark:text-rose-300"
                        >
                          <X className="h-3.5 w-3.5" />
                          Reject
                        </button>
                      </div>
                    )}
                  </div>
                ))
              ) : (
                <EmptyState
                  icon={ClipboardList}
                  title="No claims recorded"
                  description="Ownership claims appear here for administrative oversight."
                />
              )}
            </div>
          )}

          {/* Tab 5: Recovery Records */}
          {tab === 'recoveries' && (
            <div className="space-y-3">
              {overview.recoveries.length > 0 ? (
                overview.recoveries.map((rec) => (
                  <div
                    key={rec.id}
                    className="rounded-2xl border border-slate-200 bg-white p-4 text-xs dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-bold text-slate-900 dark:text-white">
                        {rec.itemTitle}
                      </span>
                      <span className="text-slate-400">
                        {rec.recoveredAt?.slice(0, 16).replace('T', ' ')}
                      </span>
                    </div>
                    <p className="mt-1 text-slate-600 dark:text-slate-300">
                      Owner: <strong>{rec.ownerName}</strong> • Claimant:{' '}
                      <strong>{rec.claimantName}</strong>
                    </p>
                    {rec.handoverNotes && (
                      <p className="mt-1 text-slate-500 dark:text-slate-400">
                        Notes: {rec.handoverNotes}
                      </p>
                    )}
                  </div>
                ))
              ) : (
                <EmptyState
                  icon={CheckCircle2}
                  title="No recoveries recorded yet"
                  description="Verified handovers appear here when an ownership claim is approved."
                />
              )}
            </div>
          )}
        </>
      )}

      <ConfirmDialog
        open={Boolean(confirmState)}
        title={
          confirmState?.type === 'role'
            ? 'Change User Role?'
            : confirmState?.type === 'deleteItem'
              ? 'Delete Listing?'
              : 'Confirm Claim Moderation?'
        }
        message={
          confirmState?.type === 'role'
            ? `Change ${confirmState.user.name}'s role to "${confirmState.nextRole}"?`
            : confirmState?.type === 'deleteItem'
              ? `Permanently delete "${confirmState.item.title}" and remove its storage images?`
              : `Mark claim for "${confirmState?.claim?.itemTitle}" as ${confirmState?.status}?`
        }
        confirmLabel="Confirm"
        destructive={
          confirmState?.type === 'deleteItem' ||
          confirmState?.status === 'rejected'
        }
        loading={processingConfirm}
        onConfirm={handleConfirmAction}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  )
}

export default AdminDashboardPage
