import { ArrowLeft, FileText } from 'lucide-react'
import { Link } from 'react-router-dom'
import PublicFooter from '../components/PublicFooter'
import PublicNavbar from '../components/PublicNavbar'

function TermsPage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <PublicNavbar />
      <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Home
        </Link>
        <div className="mt-6 rounded-3xl border border-slate-200 bg-white p-8 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2.5 text-indigo-600 dark:text-indigo-400">
            <FileText className="h-5 w-5" />
            <span className="text-xs font-bold uppercase tracking-wider">Terms of Use</span>
          </div>
          <h1 className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            FindIt AI Campus Usage Terms
          </h1>
          <div className="mt-6 space-y-4 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            <p>
              <strong>Accurate Reporting:</strong> Users agree to submit truthful lost and
              found reports and refrain from submitting false ownership claims.
            </p>
            <p>
              <strong>Advisory AI Matches &amp; Verification:</strong> AI-generated item
              suggestions and verification assessments are strictly advisory aids. Final
              handover approval rests with the item reporter or an authorized campus
              administrator.
            </p>
            <p>
              <strong>Safe Campus Handovers:</strong> Meet in well-lit, public campus areas
              (such as a student union desk, library reception, or security counter) when
              exchanging recovered items.
            </p>
            <p>
              <strong>Map Attribution:</strong> Interactive map tiles are provided via
              OpenStreetMap (© OpenStreetMap contributors), and external directions links
              open Google Maps in a new browser tab.
            </p>
          </div>
        </div>
      </main>
      <PublicFooter />
    </div>
  )
}

export default TermsPage
