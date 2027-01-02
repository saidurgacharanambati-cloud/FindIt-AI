import {
  ArrowRight,
  Building2,
  CheckCircle2,
  GraduationCap,
  Lock,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/useAuth'

const PROBLEMS = [
  {
    issue: 'Manual reporting',
    solution:
      'Snap a photo or jot quick notes—Gemini AI extracts category, color, brand, and search tags in seconds.',
  },
  {
    issue: 'Difficulty locating missing belongings',
    solution:
      'GPS location capture, interactive pin placement, and proximity-aware matching help owners locate lost items faster.',
  },
  {
    issue: 'Delayed communication',
    solution:
      'Realtime in-app notifications alert reporters immediately when a matching item or ownership claim arrives.',
  },
  {
    issue: 'Unverified ownership claims',
    solution:
      'Private verification questions and advisory AI checks protect personal items before any contact or exact coordinate details unlock.',
  },
  {
    issue: 'Lack of centralized information',
    solution:
      'One unified, searchable campus hub replaces scattered noticeboards, informal chat groups, and paper logs.',
  },
]

function AboutPage() {
  const { user } = useAuth()

  return (
    <div className="mx-auto max-w-7xl space-y-16 px-4 py-12 sm:px-6 sm:py-16">
      {/* Intro & Project Objective */}
      <section className="rounded-3xl border border-slate-200 bg-white p-7 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:p-10">
        <span className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-3.5 py-1 text-xs font-semibold text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-indigo-300">
          <Sparkles className="h-3.5 w-3.5" />
          About FindIt AI
        </span>
        <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
          Fixing fragmented campus lost &amp; found workflows
        </h1>
        <p className="mt-4 max-w-3xl text-sm leading-relaxed text-slate-600 dark:text-slate-300 sm:text-base">
          FindIt AI is an intelligent lost and found platform designed for campus
          communities. Our objective is to replace scattered noticeboards and
          unverified messaging threads with structured AI item analysis, GPS-accurate
          location pinning, and privacy-first ownership verification.
        </p>

        <div className="mt-7 flex flex-wrap gap-3">
          <Link
            to={user ? '/dashboard' : '/register'}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-500"
          >
            {user ? 'Open Dashboard' : 'Get Started'}
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            to="/how-it-works"
            className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            See How It Works
          </Link>
        </div>
      </section>

      {/* Problem Statement & Solution */}
      <section>
        <div className="max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
            Problem Statement
          </p>
          <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
            Why traditional campus recovery falls short
          </h2>
        </div>

        <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {PROBLEMS.map((item) => (
            <div
              key={item.issue}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900"
            >
              <span className="inline-flex items-center rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700 dark:bg-rose-500/15 dark:text-rose-300">
                Challenge: {item.issue}
              </span>
              <p className="mt-3 flex items-start gap-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span>{item.solution}</span>
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* AI Recovery & Privacy Approach */}
      <section className="grid gap-6 md:grid-cols-2">
        <div className="rounded-3xl border border-slate-200 bg-white p-7 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-100 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
            <Sparkles className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-xl font-bold text-slate-900 dark:text-white">
            AI-Powered Lost &amp; Found Recovery
          </h2>
          <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            Multi-agent Gemini AI analyzes uploaded photographs and item descriptions,
            compares candidate lost and found listings semantically alongside Haversine
            geographical distance, and prepares advisory verification insights—with
            automatic heuristic matching available whenever external AI services are
            busy.
          </p>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-7 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-xl font-bold text-slate-900 dark:text-white">
            Privacy &amp; Security by Design
          </h2>
          <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            PostgreSQL Row Level Security, least-privilege column permissions, and
            private object storage protect sensitive user data. Exact report and
            recovery GPS coordinates stay hidden from unrelated users, while reporter
            contact emails remain private until a claim receives explicit human
            approval.
          </p>
          <div className="mt-4 inline-flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
            <Lock className="h-3.5 w-3.5" />
            AI never auto-approves ownership claims
          </div>
        </div>
      </section>

      {/* Benefits for Students & Educational Institutions */}
      <section className="grid gap-6 md:grid-cols-2">
        <div className="rounded-3xl border border-slate-200 bg-white p-7 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-100 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400">
            <GraduationCap className="h-6 w-6" />
          </div>
          <h3 className="mt-4 text-xl font-bold text-slate-900 dark:text-white">
            How FindIt AI Helps Students
          </h3>
          <ul className="mt-4 space-y-2.5 text-sm text-slate-600 dark:text-slate-300">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              Report missing electronics, IDs, keys, or notebooks in under a minute.
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              Capture your exact GPS spot or drag a map pin directly during reporting.
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              Open walking directions in Google Maps only after your claim is approved.
            </li>
          </ul>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-7 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-100 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
            <Building2 className="h-6 w-6" />
          </div>
          <h3 className="mt-4 text-xl font-bold text-slate-900 dark:text-white">
            Benefits for Educational Institutions
          </h3>
          <ul className="mt-4 space-y-2.5 text-sm text-slate-600 dark:text-slate-300">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              Role-based moderation console with activity logs and verified recovery records.
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              Immutable original found coordinates prevent tampering while tracking safe handover transfers separately.
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              Zero paid map billing thanks to OpenStreetMap reporting and keyless Google Maps direction URLs.
            </li>
          </ul>
        </div>
      </section>
    </div>
  )
}

export default AboutPage
