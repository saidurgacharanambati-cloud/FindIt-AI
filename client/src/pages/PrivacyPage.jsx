import { ArrowLeft, Shield } from 'lucide-react'
import { Link } from 'react-router-dom'

function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Home
      </Link>
      <div className="mt-6 rounded-3xl border border-slate-200 bg-white p-8 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2.5 text-indigo-600 dark:text-indigo-400">
          <Shield className="h-5 w-5" />
          <span className="text-xs font-bold uppercase tracking-wider">Privacy Policy</span>
        </div>
        <h1 className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
          Campus Privacy &amp; Data Protection
        </h1>
        <div className="mt-6 space-y-4 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          <p>
            <strong>Account Information:</strong> Your name, email address, and optional
            campus metadata are stored in Supabase Authentication and PostgreSQL with Row
            Level Security. Personal email addresses are never shown on public item feeds.
          </p>
          <p>
            <strong>Ownership Verification &amp; Handover:</strong> Verification hints and
            claimant responses are restricted to authorized participants and campus
            administrators. Contact details are only shared between the item holder and
            claimant after a claim is approved.
          </p>
          <p>
            <strong>Image Storage &amp; AI Analysis:</strong> Item photos are uploaded to a
            private Supabase Storage bucket accessed via signed URLs. Avoid uploading
            sensitive personal documents (such as visible ID numbers) or unnecessary
            personal details into AI analysis prompts.
          </p>
          <p>
            <strong>Location Permissions:</strong> Browser geolocation during item
            reporting is optional, requested only when you explicitly click Use My Current
            Location, and never tracked in the background.
          </p>
        </div>
      </div>
    </div>
  )
}

export default PrivacyPage
