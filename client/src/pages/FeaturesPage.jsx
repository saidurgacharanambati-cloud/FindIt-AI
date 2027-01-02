import {
  ArrowRight,
  Bell,
  Camera,
  Crosshair,
  Lock,
  MapPin,
  Navigation,
  RefreshCw,
  Shield,
  ShieldCheck,
  Sparkles,
  SunMoon,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/useAuth'

const FEATURES = [
  {
    icon: Camera,
    title: 'AI Image Recognition',
    description:
      'Upload a photo to extract item title, category, color, brand, tags, and suggested verification prompts with Gemini Vision.',
  },
  {
    icon: Sparkles,
    title: 'Intelligent Item Matching',
    description:
      'Compares lost and found reports semantically alongside Haversine geographical distance, with heuristic fallback always ready.',
  },
  {
    icon: Crosshair,
    title: 'Current GPS Location Capture',
    description:
      'Capture real browser GPS coordinates with accuracy readout in metres only after explicit user interaction—never tracked in the background.',
  },
  {
    icon: MapPin,
    title: 'Manual Geographical Location Selection',
    description:
      'Click anywhere on the embedded OpenStreetMap viewer or drag the marker to pinpoint where an item was lost or found.',
  },
  {
    icon: Lock,
    title: 'Fixed Found-Item Coordinates',
    description:
      'Original found-item coordinates stay locked once submitted by a student so evidence of where the item was discovered never shifts.',
  },
  {
    icon: ShieldCheck,
    title: 'Secure Ownership Verification',
    description:
      'Private verification hints remain hidden from claimants while human reviewers approve or decline handover requests.',
  },
  {
    icon: RefreshCw,
    title: 'Recovery Location Updates',
    description:
      'If a found item moves to a campus security counter or desk, finders or admins can update the recovery spot separately without altering found coordinates.',
  },
  {
    icon: Navigation,
    title: 'Google Maps Walking Directions',
    description:
      'Approved owners get a clear Get Directions in Google Maps button targeting the authorized recovery spot using walking navigation.',
  },
  {
    icon: Bell,
    title: 'Real-Time Notifications',
    description:
      'Receive scoped live alerts via Supabase Realtime when AI matches appear, claims are submitted, or statuses change.',
  },
  {
    icon: Shield,
    title: 'Admin Management',
    description:
      'Authorized administrators oversee user roles, reports, claim moderation, recovery records, and immutable audit logs.',
  },
  {
    icon: SunMoon,
    title: 'Light and Dark Themes',
    description:
      'Switch cleanly between accessible light and dark themes across forms, dashboards, popups, and Leaflet map controls.',
  },
]

function FeaturesPage() {
  const { user } = useAuth()

  return (
    <div className="mx-auto max-w-7xl space-y-12 px-4 py-12 sm:px-6 sm:py-16">
      <section className="max-w-3xl">
        <span className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-3.5 py-1 text-xs font-semibold text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-indigo-300">
          <Sparkles className="h-3.5 w-3.5" />
          Platform Capabilities
        </span>
        <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
          Built for accuracy, GPS precision, and strict privacy
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300 sm:text-base">
          Every feature in FindIt AI is engineered to reunite campus owners with lost
          items without exposing sensitive coordinates or personal contact details early.
        </p>
      </section>

      <section className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map(({ icon: Icon, title, description }) => (
          <article
            key={title}
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs transition hover:border-indigo-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-500/40"
          >
            <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-100 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
              <Icon className="h-5 w-5" />
            </div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">{title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              {description}
            </p>
          </article>
        ))}
      </section>

      <section className="rounded-3xl bg-indigo-600 px-6 py-10 text-white shadow-lg sm:flex sm:items-center sm:justify-between sm:px-10">
        <div>
          <h2 className="text-xl font-bold sm:text-2xl">
            Ready to test smart GPS reporting and AI matching?
          </h2>
          <p className="mt-1.5 text-sm text-indigo-100">
            Sign in or review the full 10-step recovery flow to see how claims unlock
            directions safely.
          </p>
        </div>
        <div className="mt-5 flex flex-wrap gap-3 sm:mt-0">
          <Link
            to={user ? '/dashboard' : '/register'}
            className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-indigo-700 hover:bg-indigo-50"
          >
            {user ? 'Open Dashboard' : 'Register Free'}
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            to="/how-it-works"
            className="rounded-xl border border-indigo-400 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
          >
            How It Works
          </Link>
        </div>
      </section>
    </div>
  )
}

export default FeaturesPage
