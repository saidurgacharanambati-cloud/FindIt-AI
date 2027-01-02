import {
  ArrowRight,
  Camera,
  Compass,
  FileSearch,
  HelpCircle,
  Info,
  Lock,
  Navigation,
  Sparkles,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/useAuth'

const QUICK_EXPLORE = [
  {
    to: '/about',
    icon: Info,
    title: 'About FindIt AI',
    summary: 'Learn how we solve fragmented campus lost & found recovery with strict privacy.',
  },
  {
    to: '/features',
    icon: Sparkles,
    title: 'Core Features',
    summary: 'Explore AI vision, GPS location capture, Haversine matching, and recovery navigation.',
  },
  {
    to: '/how-it-works',
    icon: Navigation,
    title: 'How It Works',
    summary: 'Follow the 10-step journey from GPS report to human-approved item handover.',
  },
  {
    to: '/faq',
    icon: HelpCircle,
    title: 'Frequently Asked Questions',
    summary: 'Read answers on GPS permissions, coordinate privacy, and verification proof.',
  },
]

function HomePage() {
  const { user } = useAuth()

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-slate-200 bg-white dark:border-slate-800/80 dark:bg-slate-950">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:py-24">
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-3.5 py-1 text-xs font-semibold text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-indigo-300">
              <Sparkles className="h-3.5 w-3.5" />
              Intelligent Campus Lost &amp; Found
            </div>

            <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-5xl lg:text-6xl">
              Lost Something? Find It Smarter with{' '}
              <span className="text-indigo-600 dark:text-indigo-400">AI.</span>
            </h1>

            <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-600 dark:text-slate-300 sm:text-lg">
              FindIt AI helps students reconnect with lost belongings through
              intelligent image recognition, AI-powered matching, exact GPS location
              pinning, and secure ownership verification.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              {user ? (
                <Link
                  to="/dashboard"
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-500"
                >
                  Open Dashboard
                  <ArrowRight className="h-4 w-4" />
                </Link>
              ) : (
                <>
                  <Link
                    to="/register"
                    className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-500"
                  >
                    Register
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    to="/login"
                    className="rounded-xl border border-slate-300 bg-white px-6 py-3.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    Login
                  </Link>
                </>
              )}

              <Link
                to="/how-it-works"
                className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-semibold text-indigo-600 transition hover:text-indigo-500 dark:text-indigo-400"
              >
                How It Works
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          {/* Guided Recovery Workflow Preview */}
          <div className="lg:col-span-5">
            <div className="rounded-3xl border border-slate-200 bg-slate-50 p-5 shadow-lg dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <Compass className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Guided Recovery Workflow
                  </span>
                </div>
                <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300">
                  Privacy-First
                </span>
              </div>

              <div className="mt-4 space-y-3">
                <div className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-950">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400">
                    <Camera className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-xs font-semibold text-slate-900 dark:text-white">
                      1. Photo, Notes &amp; GPS Pin
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      Gemini Vision extracts item attributes while your confirmed GPS or
                      manual pin records the location.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-950">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-100 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
                    <FileSearch className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-xs font-semibold text-slate-900 dark:text-white">
                      2. Semantic &amp; Proximity Match
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      AI matching compares appearance, category, and Haversine distance
                      between lost and found reports.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-950">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
                    <Lock className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-xs font-semibold text-slate-900 dark:text-white">
                      3. Verified Handover &amp; Directions
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      Exact recovery coordinates and Google Maps walking directions unlock
                      only after human claim approval.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Explore Dedicated Public Pages */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {QUICK_EXPLORE.map(({ to, icon: Icon, title, summary }) => (
            <Link
              key={to}
              to={to}
              className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs transition hover:border-indigo-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-500/40"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
                <Icon className="h-4 w-4" />
              </div>
              <h2 className="mt-3 text-sm font-bold text-slate-900 group-hover:text-indigo-600 dark:text-white dark:group-hover:text-indigo-400">
                {title}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                {summary}
              </p>
            </Link>
          ))}
        </div>
      </section>
    </>
  )
}

export default HomePage
