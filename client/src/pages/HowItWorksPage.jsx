import { ArrowRight, Info, Lock, Navigation } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/useAuth'

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Report a lost item',
    description:
      'Describe the missing item, attach an optional photo for Gemini AI extraction, and save the spot where it was last seen.',
  },
  {
    step: '02',
    title: 'Report a found item',
    description:
      'Upload a photo of the found belonging, add an optional verification question, and record where the item was discovered.',
  },
  {
    step: '03',
    title: 'Capture and confirm GPS location',
    description:
      'Use your device GPS or drag the map pin manually, review the accuracy indicator, and click Confirm Location before submitting.',
  },
  {
    step: '04',
    title: 'AI analyzes and matches reports',
    description:
      'FindIt AI evaluates item attributes alongside Haversine geographical proximity to highlight high-confidence candidate matches.',
  },
  {
    step: '05',
    title: 'Potential owner receives a match notification',
    description:
      'Scoped real-time notifications alert the potential owner so they can inspect the candidate report immediately.',
  },
  {
    step: '06',
    title: 'Owner submits an ownership claim',
    description:
      'The claimant answers the reporter’s verification prompt and provides identifying proof without seeing private hints or exact coordinates yet.',
  },
  {
    step: '07',
    title: 'Finder or authorized administrator verifies ownership',
    description:
      'An authorized human reviewer inspects the claimant’s response (with optional advisory AI guidance) and approves or declines the claim.',
  },
  {
    step: '08',
    title: 'Approved owner receives authorized recovery location information',
    description:
      'Approval unlocks contact email details and the exact saved or updated recovery spot inside My Claims and Item Details.',
  },
  {
    step: '09',
    title: 'Owner follows Google Maps directions',
    description:
      'Using Get Directions in Google Maps opens walking navigation from the owner’s current position to the authorized recovery spot.',
  },
  {
    step: '10',
    title: 'Complete the item handover',
    description:
      'Once handed over, the recovery is recorded and active recovery directions are automatically disabled so stale pickup links are never shown.',
  },
]

function HowItWorksPage() {
  const { user } = useAuth()

  return (
    <div className="mx-auto max-w-7xl space-y-12 px-4 py-12 sm:px-6 sm:py-16">
      <section className="max-w-3xl">
        <span className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-3.5 py-1 text-xs font-semibold text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-indigo-300">
          <Navigation className="h-3.5 w-3.5" />
          Recovery Workflow
        </span>
        <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
          From GPS report to verified return in ten steps
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300 sm:text-base">
          Every stage is designed so legitimate owners reach their belongings easily
          while keeping exact coordinates and personal details protected until approval.
        </p>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {WORKFLOW_STEPS.map((item) => (
          <div
            key={item.step}
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs dark:border-slate-800 dark:bg-slate-900"
          >
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-xs font-bold text-white">
              {item.step}
            </span>
            <h2 className="mt-4 text-base font-bold text-slate-900 dark:text-white">
              {item.title}
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              {item.description}
            </p>
          </div>
        ))}
      </section>

      {/* Fixed Original Spot vs Separate Recovery Location Explanation */}
      <section className="grid gap-6 md:grid-cols-2">
        <div className="rounded-3xl border border-emerald-200 bg-emerald-50/70 p-6 dark:border-emerald-500/30 dark:bg-emerald-500/10">
          <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300">
            <Lock className="h-5 w-5" />
            <h2 className="text-base font-bold">Original Found Location Remains Fixed</h2>
          </div>
          <p className="mt-2.5 text-sm leading-relaxed text-emerald-950/90 dark:text-emerald-100/90">
            Once a student submits a found item report, its original geographical
            coordinates are locked and cannot be overwritten later. This preserves an
            accurate historical record of where the item was discovered for matching
            and auditing.
          </p>
        </div>

        <div className="rounded-3xl border border-purple-200 bg-purple-50/70 p-6 dark:border-purple-500/30 dark:bg-purple-500/10">
          <div className="flex items-center gap-2 text-purple-800 dark:text-purple-300">
            <Info className="h-5 w-5" />
            <h2 className="text-base font-bold">Separate Recovery Location Updates</h2>
          </div>
          <p className="mt-2.5 text-sm leading-relaxed text-purple-950/90 dark:text-purple-100/90">
            If the finder moves the item to a Campus Security desk or Lost &amp; Found
            office, they or an administrator can update the dedicated recovery location
            separately. Approved owners are automatically routed to that updated safe
            recovery spot rather than the old found spot.
          </p>
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 sm:px-8">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Have questions about GPS privacy or verification?
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Read our FAQ or sign in to submit a report right away.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link
            to="/faq"
            className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Read FAQ
          </Link>
          <Link
            to={user ? '/report' : '/register'}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
          >
            {user ? 'Report an Item' : 'Create Free Account'}
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </div>
  )
}

export default HowItWorksPage
