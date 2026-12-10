import {
  ArrowRight,
  BellRing,
  CheckCircle2,
  MapPin,
  PlusCircle,
  Search,
  Sparkles,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import ItemCard from '../components/ItemCard'
import { fetchHealth, fetchItems, fetchStats } from '../services/api'

const WORKFLOW_STEPS = [
  {
    icon: Sparkles,
    title: '1. Snap & Auto-Tag',
    description:
      'Upload a photo of a lost or found item. Gemini AI extracts category, color, brand, tags, and a smart verification question.',
  },
  {
    icon: Search,
    title: '2. Semantic AI Matching',
    description:
      'FindIt AI compares new reports against opposite-type listings on campus and ranks likely matches with clear reasoning.',
  },
  {
    icon: MapPin,
    title: '3. Campus Map Pinning',
    description:
      'Pinpoint the building or quad where the item was last seen or turned in using interactive campus mapping.',
  },
  {
    icon: BellRing,
    title: '4. Instant Alerts & Handover',
    description:
      'Receive real-time notifications on high-confidence matches and verify ownership securely before handover.',
  },
]

function HomePage() {
  const [recentItems, setRecentItems] = useState([])
  const [loadingItems, setLoadingItems] = useState(true)
  const [health, setHealth] = useState(null)
  const [stats, setStats] = useState(null)

  useEffect(() => {
    let active = true

    async function loadInitialData() {
      try {
        const [healthData, itemsData, statsData] = await Promise.allSettled([
          fetchHealth(),
          fetchItems({ status: 'open', limit: 6 }),
          fetchStats(),
        ])

        if (!active) return
        if (healthData.status === 'fulfilled') {
          setHealth(healthData.value)
        }
        if (itemsData.status === 'fulfilled') {
          setRecentItems(itemsData.value)
        }
        if (statsData.status === 'fulfilled') {
          setStats(statsData.value)
        }
      } finally {
        if (active) setLoadingItems(false)
      }
    }

    loadInitialData()
    return () => {
      active = false
    }
  }, [])

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      {/* Hero Section */}
      <section className="relative overflow-hidden rounded-3xl border border-slate-800 bg-gradient-to-br from-slate-900 via-slate-950 to-indigo-950/50 p-8 sm:p-12">
        <div className="max-w-3xl">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3.5 py-1 text-xs font-medium text-indigo-300">
            <Sparkles className="h-3.5 w-3.5" />
            AI-Powered Campus Lost &amp; Found
          </div>

          <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-5xl">
            Reunite lost campus items faster with{' '}
            <span className="text-indigo-400">Gemini AI</span>
          </h1>

          <p className="mt-4 text-base leading-relaxed text-slate-300 sm:text-lg">
            Report lost belongings or found items in seconds. FindIt AI
            auto-tags photos, matches lost and found reports semantically, maps
            campus hotspots, and verifies ownership claims.
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              to="/report?type=lost"
              className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-rose-500"
            >
              <PlusCircle className="h-4 w-4" />
              Report Lost Item
            </Link>
            <Link
              to="/report?type=found"
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-emerald-500"
            >
              <CheckCircle2 className="h-4 w-4" />
              Report Found Item
            </Link>
            <Link
              to="/explore"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/80 px-5 py-3 text-sm font-semibold text-slate-200 transition hover:border-slate-600 hover:bg-slate-800"
            >
              Browse Feed
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {health && (
            <div className="mt-6 flex flex-wrap items-center gap-3 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-emerald-300">
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                API Connected
              </span>
              <span>
                Firestore:{' '}
                <strong className="text-slate-200">
                  {health.integrations?.firebaseAdmin ? 'Ready' : 'Needs .env'}
                </strong>
              </span>
              <span>
                Gemini AI:{' '}
                <strong className="text-slate-200">
                  {health.integrations?.gemini ? 'Ready' : 'Needs .env'}
                </strong>
              </span>
            </div>
          )}
        </div>
      </section>

      {/* Campus Recovery Stats */}
      {stats && (
        <section className="mt-8 grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
            <p className="text-xs font-medium uppercase tracking-wider text-rose-300">
              Open Lost Reports
            </p>
            <p className="mt-2 text-3xl font-extrabold text-white">
              {stats.lostOpen}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
            <p className="text-xs font-medium uppercase tracking-wider text-emerald-300">
              Open Found Reports
            </p>
            <p className="mt-2 text-3xl font-extrabold text-white">
              {stats.foundOpen}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
            <p className="text-xs font-medium uppercase tracking-wider text-sky-300">
              Items Reunited
            </p>
            <p className="mt-2 text-3xl font-extrabold text-white">
              {stats.resolved}
            </p>
          </div>
        </section>
      )}

      {/* Workflow Section */}
      <section className="mt-12">
        <h2 className="text-xl font-bold text-white sm:text-2xl">
          How FindIt AI Works
        </h2>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {WORKFLOW_STEPS.map(({ icon: Icon, title, description }) => (
            <div
              key={title}
              className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5"
            >
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-400">
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="font-semibold text-white">{title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-400">
                {description}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Recent Reports */}
      <section className="mt-12">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-white sm:text-2xl">
              Recent Open Reports
            </h2>
            <p className="text-sm text-slate-400">
              Latest lost and found items reported across campus
            </p>
          </div>
          <Link
            to="/explore"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-indigo-400 hover:text-indigo-300"
          >
            View all
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {loadingItems ? (
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-72 animate-pulse rounded-2xl border border-slate-800 bg-slate-900/60"
              />
            ))}
          </div>
        ) : recentItems.length > 0 ? (
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {recentItems.map((item) => (
              <ItemCard key={item.id} item={item} />
            ))}
          </div>
        ) : (
          <div className="mt-6 rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-10 text-center">
            <p className="text-sm text-slate-300">
              No open items to display yet. Configure Firebase in{' '}
              <code className="text-indigo-300">.env</code> and report the first
              lost or found item!
            </p>
            <Link
              to="/report"
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
            >
              <PlusCircle className="h-4 w-4" />
              Create First Report
            </Link>
          </div>
        )}
      </section>
    </div>
  )
}

export default HomePage
