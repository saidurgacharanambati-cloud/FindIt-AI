import {
  ArrowRight,
  Bell,
  CheckCircle2,
  ClipboardList,
  FolderKanban,
  MapPin,
  PlusCircle,
  Search,
  Shield,
  Sparkles,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import ConfigNotice from '../components/ConfigNotice'
import EmptyState from '../components/ui/EmptyState'
import { ListSkeleton, StatSkeleton } from '../components/ui/Skeleton'
import { useAuth } from '../context/useAuth'
import {
  fetchClaims,
  fetchItems,
  fetchMyAiMatches,
  fetchNotifications,
} from '../services/api'

function DashboardPage() {
  const { user, profile, isAdmin, realtimeTick } = useAuth()
  const [myItems, setMyItems] = useState([])
  const [claims, setClaims] = useState({ incoming: [], outgoing: [], recoveries: [] })
  const [matches, setMatches] = useState([])
  const [notifications, setNotifications] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!user?.id) return undefined
    let active = true

    Promise.allSettled([
      fetchItems({ reporterId: user.id, limit: 100 }),
      fetchClaims(),
      fetchMyAiMatches(),
      fetchNotifications(),
    ])
      .then(([itemsRes, claimsRes, matchesRes, notifsRes]) => {
        if (!active) return
        if (itemsRes.status === 'fulfilled') setMyItems(itemsRes.value)
        if (claimsRes.status === 'fulfilled') setClaims(claimsRes.value)
        if (matchesRes.status === 'fulfilled') setMatches(matchesRes.value)
        if (notifsRes.status === 'fulfilled') setNotifications(notifsRes.value)

        const allFailed = [itemsRes, claimsRes, matchesRes, notifsRes].every(
          (r) => r.status === 'rejected',
        )
        if (allFailed) {
          setError('Unable to reach backend services. Verify the Express server is running.')
        } else {
          setError('')
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [user?.id, realtimeTick])

  const studentName =
    profile?.name ||
    user?.user_metadata?.full_name ||
    user?.email?.split('@')[0] ||
    'Student'

  const activeLost = myItems.filter((i) => i.type === 'lost' && i.status !== 'resolved').length
  const activeFound = myItems.filter((i) => i.type === 'found' && i.status !== 'resolved').length
  const resolvedCount = Math.max(
    myItems.filter((i) => i.status === 'resolved').length,
    claims.recoveries?.length || 0,
  )
  const activeClaimsCount =
    (claims.incoming || []).filter((c) => c.status === 'pending').length +
    (claims.outgoing || []).filter((c) => c.status === 'pending').length

  const statCards = [
    {
      label: 'My Total Reports',
      value: myItems.length,
      tone: 'text-indigo-600 dark:text-indigo-400',
      to: '/my-reports',
    },
    {
      label: 'Active Lost Reports',
      value: activeLost,
      tone: 'text-rose-600 dark:text-rose-400',
      to: '/my-reports',
    },
    {
      label: 'Active Found Reports',
      value: activeFound,
      tone: 'text-emerald-600 dark:text-emerald-400',
      to: '/my-reports',
    },
    {
      label: 'Potential AI Matches',
      value: matches.length,
      tone: 'text-blue-600 dark:text-blue-400',
      to: '/ai-matches',
    },
    {
      label: 'Active Ownership Claims',
      value: activeClaimsCount,
      tone: 'text-amber-600 dark:text-amber-400',
      to: '/claims',
    },
    {
      label: 'Successfully Recovered',
      value: resolvedCount,
      tone: 'text-emerald-600 dark:text-emerald-400',
      to: '/claims',
    },
  ]

  const pendingClaims = [
    ...(claims.incoming || []).filter((c) => c.status === 'pending'),
    ...(claims.outgoing || []).filter((c) => c.status === 'pending'),
  ].slice(0, 4)

  return (
    <div className="space-y-6">
      {/* Welcome Banner & Quick Actions */}
      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:p-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              Student Workspace
            </p>
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
              Welcome back, {studentName}!
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-slate-600 dark:text-slate-400">
              Manage your campus reports, review AI match suggestions, respond to
              verification requests, and track recoveries.
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <Link
              to="/report?type=lost"
              className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-rose-500 sm:text-sm"
            >
              <PlusCircle className="h-4 w-4" />
              Report Lost Item
            </Link>
            <Link
              to="/report?type=found"
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-500 sm:text-sm"
            >
              <CheckCircle2 className="h-4 w-4" />
              Report Found Item
            </Link>
            <Link
              to="/explore"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800 sm:text-sm"
            >
              <Search className="h-4 w-4" />
              Explore Items
            </Link>
            <Link
              to="/map"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800 sm:text-sm"
            >
              <MapPin className="h-4 w-4" />
              Open Campus Map
            </Link>
          </div>
        </div>
      </section>

      {isAdmin && (
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-5 py-3.5 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2.5">
            <Shield className="h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
            <span>
              <strong>Administrator Access Active:</strong> Moderation logs, user roles,
              and campus coordinates can be managed in the Admin Console.
            </span>
          </div>
          <Link
            to="/admin"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-500"
          >
            Open Admin Console
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}

      {error && <ConfigNotice title="Workspace Notice" message={error} />}

      {/* Database-Derived Statistics */}
      {loading ? (
        <StatSkeleton count={6} />
      ) : (
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {statCards.map((card) => (
            <Link
              key={card.label}
              to={card.to}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs transition hover:border-indigo-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-500/40"
            >
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {card.label}
              </p>
              <p className={`mt-2 text-2xl font-extrabold ${card.tone}`}>{card.value}</p>
            </Link>
          ))}
        </section>
      )}

      {/* Activity Grid */}
      {loading ? (
        <ListSkeleton count={4} />
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Latest AI Matches */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
                <Sparkles className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                Latest AI Matches
              </h2>
              <Link
                to="/ai-matches"
                className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
              >
                View all
              </Link>
            </div>

            <div className="mt-4 space-y-3">
              {matches.length > 0 ? (
                matches.slice(0, 3).map((m) => (
                  <div
                    key={m.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-indigo-600 dark:text-indigo-400">
                        {m.matchScore}% Match ({m.confidence})
                      </span>
                      <span className="uppercase text-slate-400">{m.matchSource}</span>
                    </div>
                    <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                      {m.lostItem?.title} ↔ {m.foundItem?.title}
                    </p>
                    <p className="mt-1 line-clamp-2 text-xs text-slate-600 dark:text-slate-400">
                      {m.reason}
                    </p>
                  </div>
                ))
              ) : (
                <EmptyState
                  icon={Sparkles}
                  title="No AI matches yet"
                  description="Report a lost or found item to let Gemini AI scan for potential matches."
                />
              )}
            </div>
          </section>

          {/* Recent Notifications */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
                <Bell className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                Recent Notifications
              </h2>
              <Link
                to="/notifications"
                className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
              >
                View all
              </Link>
            </div>

            <div className="mt-4 space-y-3">
              {notifications.length > 0 ? (
                notifications.slice(0, 4).map((n) => (
                  <div
                    key={n.id}
                    className={`rounded-xl border p-3.5 text-xs ${
                      n.read
                        ? 'border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-950'
                        : 'border-indigo-200 bg-indigo-50/70 dark:border-indigo-500/30 dark:bg-indigo-500/10'
                    }`}
                  >
                    <p className="font-semibold text-slate-900 dark:text-white">{n.title}</p>
                    <p className="mt-1 text-slate-600 dark:text-slate-300">{n.body}</p>
                  </div>
                ))
              ) : (
                <EmptyState
                  icon={Bell}
                  title="All caught up"
                  description="Realtime alerts for AI matches and ownership claims appear here."
                />
              )}
            </div>
          </section>

          {/* Active Reports */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
                <FolderKanban className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                Your Recent Reports
              </h2>
              <Link
                to="/my-reports"
                className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
              >
                Manage reports
              </Link>
            </div>

            <div className="mt-4 space-y-2.5">
              {myItems.length > 0 ? (
                myItems.slice(0, 4).map((item) => (
                  <Link
                    key={item.id}
                    to={`/items/${item.id}`}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 transition hover:border-indigo-300 dark:border-slate-800 dark:bg-slate-950"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                        {item.title}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {item.building || 'Campus'} • {item.eventDate}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                        item.type === 'lost'
                          ? 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300'
                          : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                      }`}
                    >
                      {item.status}
                    </span>
                  </Link>
                ))
              ) : (
                <EmptyState
                  icon={FolderKanban}
                  title="No reports submitted yet"
                  description="Publish your first lost or found report to get started."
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
          </section>

          {/* Pending Ownership Claims & Recovery Summary */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
                <ClipboardList className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                Pending Claims &amp; Recoveries
              </h2>
              <Link
                to="/claims"
                className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
              >
                Open claims
              </Link>
            </div>

            <div className="mt-4 space-y-2.5">
              {pendingClaims.length > 0 ? (
                pendingClaims.map((claim) => (
                  <Link
                    key={claim.id}
                    to="/claims"
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 transition hover:border-indigo-300 dark:border-slate-800 dark:bg-slate-950"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                        {claim.itemTitle}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {claim.ownerId === user?.id
                          ? `Incoming claim from ${claim.claimantName}`
                          : 'Outgoing verification submitted'}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold capitalize text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
                      {claim.status}
                    </span>
                  </Link>
                ))
              ) : (
                <EmptyState
                  icon={ClipboardList}
                  title="No pending claims"
                  description={`Recovered items recorded: ${resolvedCount}. Ownership claims awaiting review appear here.`}
                />
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  )
}

export default DashboardPage
