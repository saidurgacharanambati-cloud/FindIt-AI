import {
  Bell,
  Check,
  CheckCircle2,
  ClipboardList,
  Loader2,
  Package,
  Radio,
  Shield,
  Sparkles,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import ConfigNotice from '../components/ConfigNotice'
import ItemCard from '../components/ItemCard'
import { useAuth } from '../context/useAuth'
import {
  fetchAdminOverview,
  fetchClaims,
  fetchItems,
  fetchNotifications,
  markNotificationRead,
  reviewClaim,
  verifyClaimWithAI,
} from '../services/api'

function DashboardPage() {
  const { user, profile, isAdmin, realtimeTick, refreshUnreadCount } = useAuth()
  const [tab, setTab] = useState('items')
  const [myItems, setMyItems] = useState([])
  const [claims, setClaims] = useState({ incoming: [], outgoing: [] })
  const [notifications, setNotifications] = useState([])
  const [adminOverview, setAdminOverview] = useState(null)
  const [loading, setLoading] = useState(Boolean(user))
  const [error, setError] = useState('')
  const [assessments, setAssessments] = useState({})
  const [verifyingId, setVerifyingId] = useState(null)

  const reloadDashboardData = useCallback(async () => {
    if (!user) return
    const requests = [
      fetchItems({ reporterId: user.id, limit: 50 }),
      fetchClaims(),
      fetchNotifications(),
    ]
    if (isAdmin) {
      requests.push(fetchAdminOverview())
    }
    const [itemsData, claimsData, notifData, adminData] = await Promise.all(requests)
    setMyItems(itemsData)
    setClaims(claimsData)
    setNotifications(notifData)
    if (adminData) {
      setAdminOverview(adminData)
    }
  }, [user, isAdmin])

  useEffect(() => {
    if (!user) return undefined
    let active = true

    const requests = [
      fetchItems({ reporterId: user.id, limit: 50 }),
      fetchClaims(),
      fetchNotifications(),
    ]
    if (isAdmin) {
      requests.push(fetchAdminOverview())
    }

    Promise.all(requests)
      .then(([itemsData, claimsData, notifData, adminData]) => {
        if (!active) return
        setMyItems(itemsData)
        setClaims(claimsData)
        setNotifications(notifData)
        if (adminData) setAdminOverview(adminData)
        setError('')
      })
      .catch((err) => {
        if (!active) return
        setError(
          err.response?.data?.error ||
            'Unable to load dashboard data. Verify backend Supabase configuration.',
        )
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [user, isAdmin, realtimeTick])

  const handleReviewClaim = async (claimId, status) => {
    try {
      await reviewClaim(claimId, { status })
      await reloadDashboardData()
      refreshUnreadCount()
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to update claim.')
    }
  }

  const handleAiVerifyClaim = async (claimId) => {
    setVerifyingId(claimId)
    setError('')
    try {
      const assessment = await verifyClaimWithAI(claimId)
      setAssessments((prev) => ({ ...prev, [claimId]: assessment }))
    } catch (err) {
      setError(err.response?.data?.error || 'Unable to run Gemini claim verification.')
    } finally {
      setVerifyingId(null)
    }
  }

  const handleMarkRead = async (notificationId) => {
    try {
      await markNotificationRead(notificationId)
      setNotifications((prev) =>
        prev.map((n) => (n.id === notificationId ? { ...n, read: true } : n)),
      )
      refreshUnreadCount()
    } catch {
      // ignore
    }
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12">
        <ConfigNotice
          title="Sign In to View Dashboard"
          message="Track your reported items, verify incoming ownership claims, and manage AI match alerts."
        />
        <Link
          to="/auth"
          className="mt-4 inline-block rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
        >
          Go to Sign In
        </Link>
      </div>
    )
  }

  const tabs = [
    { id: 'items', label: `My Reports (${myItems.length})`, icon: Package },
    {
      id: 'claims',
      label: `Claims (${claims.incoming.length + claims.outgoing.length})`,
      icon: ClipboardList,
    },
    {
      id: 'notifications',
      label: `Alerts (${notifications.filter((n) => !n.read).length} unread)`,
      icon: Bell,
    },
  ]

  if (isAdmin) {
    tabs.push({ id: 'admin', label: 'Admin Audit', icon: Shield })
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white sm:text-3xl">
            My Campus Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Signed in as {profile?.name || user.email} ({profile?.role || 'student'})
          </p>
        </div>

        <span className="inline-flex items-center gap-2 self-start rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-xs font-semibold text-emerald-300">
          <Radio className="h-3.5 w-3.5" />
          Supabase Realtime Alerts Active
        </span>
      </div>

      {error && (
        <div className="mt-5">
          <ConfigNotice title="Dashboard Sync Notice" message={error} />
        </div>
      )}

      {/* Tabs */}
      <div className="mt-6 flex flex-wrap gap-2 border-b border-slate-800 pb-3">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition ${
              tab === id
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="py-12 text-center text-sm text-slate-400">
          Loading your activity...
        </div>
      ) : (
        <div className="mt-6">
          {tab === 'items' && (
            myItems.length > 0 ? (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {myItems.map((item) => (
                  <ItemCard key={item.id} item={item} />
                ))}
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-slate-800 p-10 text-center text-sm text-slate-400">
                You haven&apos;t reported any lost or found items yet.
              </div>
            )
          )}

          {tab === 'claims' && (
            <div className="grid gap-6 lg:grid-cols-2">
              <div className="space-y-3">
                <h2 className="text-base font-semibold text-white">
                  Incoming Claims on Your Items
                </h2>
                {claims.incoming.length > 0 ? (
                  claims.incoming.map((claim) => (
                    <div
                      key={claim.id}
                      className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <Link
                          to={`/items/${claim.itemId}`}
                          className="font-semibold text-indigo-300 hover:underline"
                        >
                          {claim.itemTitle}
                        </Link>
                        <span className="rounded bg-slate-800 px-2 py-0.5 capitalize text-slate-300">
                          {claim.status}
                        </span>
                      </div>
                      <p className="mt-2 text-xs text-slate-400">
                        From: {claim.claimantName}
                        {claim.claimantEmail ? ` (${claim.claimantEmail})` : ''}
                      </p>
                      {claim.verificationAnswer && (
                        <p className="mt-2 rounded-lg bg-slate-950 p-2.5 text-xs text-slate-200">
                          <strong>Answer:</strong> {claim.verificationAnswer}
                        </p>
                      )}
                      {claim.message && (
                        <p className="mt-2 text-xs text-slate-300">
                          {claim.message}
                        </p>
                      )}
                      {(assessments[claim.id] || claim.aiAssessment) && (
                        <div className="mt-2.5 rounded-xl border border-indigo-500/30 bg-indigo-500/10 p-2.5 text-xs text-indigo-100">
                          {(() => {
                            const assessment = assessments[claim.id] || claim.aiAssessment
                            return (
                              <>
                                <div className="flex items-center justify-between font-semibold">
                                  <span className="flex items-center gap-1 text-indigo-300">
                                    <Sparkles className="h-3.5 w-3.5" />
                                    Gemini Assessment ({assessment.confidenceScore}%)
                                  </span>
                                  <span className="text-[10px] uppercase text-indigo-200">
                                    {assessment.recommendedAction}
                                  </span>
                                </div>
                                <p className="mt-1 text-indigo-100/90">
                                  {assessment.summary}
                                </p>
                              </>
                            )
                          })()}
                        </div>
                      )}
                      {claim.status === 'pending' && (
                        <div className="mt-3 flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => handleAiVerifyClaim(claim.id)}
                            disabled={verifyingId === claim.id}
                            className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
                          >
                            {verifyingId === claim.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Sparkles className="h-3.5 w-3.5" />
                            )}
                            AI Verify
                          </button>
                          <button
                            type="button"
                            onClick={() => handleReviewClaim(claim.id, 'approved')}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                          >
                            <Check className="h-3.5 w-3.5" />
                            Approve Handover
                          </button>
                          <button
                            type="button"
                            onClick={() => handleReviewClaim(claim.id, 'rejected')}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 px-3 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/10"
                          >
                            <X className="h-3.5 w-3.5" />
                            Decline
                          </button>
                        </div>
                      )}
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-slate-500">No incoming claims yet.</p>
                )}
              </div>

              <div className="space-y-3">
                <h2 className="text-base font-semibold text-white">
                  Claims You Submitted
                </h2>
                {claims.outgoing.length > 0 ? (
                  claims.outgoing.map((claim) => (
                    <div
                      key={claim.id}
                      className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <Link
                          to={`/items/${claim.itemId}`}
                          className="font-semibold text-indigo-300 hover:underline"
                        >
                          {claim.itemTitle}
                        </Link>
                        <span className="rounded bg-slate-800 px-2 py-0.5 capitalize text-slate-300">
                          {claim.status}
                        </span>
                      </div>
                      <p className="mt-2 text-xs text-slate-300">
                        {claim.verificationAnswer || claim.message}
                      </p>
                      {claim.status === 'approved' && claim.ownerEmail && (
                        <p className="mt-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-2 text-xs text-emerald-200">
                          Approved handover contact: {claim.ownerName} ({claim.ownerEmail})
                        </p>
                      )}
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-slate-500">
                    You have not submitted any claims.
                  </p>
                )}
              </div>
            </div>
          )}

          {tab === 'notifications' && (
            <div className="space-y-3">
              {notifications.length > 0 ? (
                notifications.map((notif) => (
                  <div
                    key={notif.id}
                    className={`flex items-start justify-between gap-4 rounded-2xl border p-4 ${
                      notif.read
                        ? 'border-slate-800 bg-slate-900/40'
                        : 'border-indigo-500/40 bg-indigo-500/10'
                    }`}
                  >
                    <div>
                      <p className="text-sm font-semibold text-white">
                        {notif.title}
                      </p>
                      <p className="mt-1 text-xs text-slate-300">{notif.body}</p>
                      {notif.itemId && (
                        <Link
                          to={`/items/${notif.itemId}`}
                          className="mt-2 inline-block text-xs font-medium text-indigo-400 hover:underline"
                        >
                          View Item
                        </Link>
                      )}
                    </div>
                    {!notif.read && (
                      <button
                        type="button"
                        onClick={() => handleMarkRead(notif.id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1 text-xs text-slate-200 hover:bg-slate-700"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Mark read
                      </button>
                    )}
                  </div>
                ))
              ) : (
                <p className="text-xs text-slate-500">No notifications yet.</p>
              )}
            </div>
          )}

          {tab === 'admin' && isAdmin && adminOverview && (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-5">
                {[
                  { label: 'Users', value: adminOverview.metrics.users },
                  { label: 'Lost Items', value: adminOverview.metrics.lostItems },
                  { label: 'Found Items', value: adminOverview.metrics.foundItems },
                  { label: 'Pending Claims', value: adminOverview.metrics.pendingClaims },
                  { label: 'Recoveries', value: adminOverview.metrics.recoveries },
                ].map((metric) => (
                  <div
                    key={metric.label}
                    className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4"
                  >
                    <p className="text-xs text-slate-400">{metric.label}</p>
                    <p className="mt-1 text-2xl font-bold text-white">
                      {metric.value}
                    </p>
                  </div>
                ))}
              </div>

              <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
                <h2 className="text-sm font-semibold text-white">
                  Recent Administrator Activity Logs
                </h2>
                {adminOverview.activityLogs.length > 0 ? (
                  <div className="mt-3 space-y-2 text-xs">
                    {adminOverview.activityLogs.map((log) => (
                      <div
                        key={log.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-950 px-3 py-2 text-slate-300"
                      >
                        <span>
                          <strong className="text-amber-300">{log.action}</strong>{' '}
                          on {log.target_table}
                        </span>
                        <span className="text-slate-500">
                          {log.created_at?.slice(0, 19).replace('T', ' ')}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-2 text-xs text-slate-500">
                    No moderation logs recorded yet.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default DashboardPage
