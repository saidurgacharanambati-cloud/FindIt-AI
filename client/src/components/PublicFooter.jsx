import { Compass } from 'lucide-react'
import { Link } from 'react-router-dom'

function PublicFooter() {
  return (
    <footer className="border-t border-slate-200 bg-white py-12 text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="grid gap-8 md:grid-cols-4">
          <div className="md:col-span-2">
            <Link to="/" className="inline-flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-600 text-white">
                <Compass className="h-4 w-4" />
              </span>
              <span className="text-base font-bold text-slate-900 dark:text-white">
                FindIt AI
              </span>
            </Link>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              An AI-powered campus lost and found platform built for educational
              communities to report belongings, capture accurate GPS pins, identify
              matches, and verify ownership safely before handover.
            </p>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-900 dark:text-white">
              Platform
            </h3>
            <ul className="mt-3 space-y-2">
              <li>
                <Link to="/" className="hover:text-indigo-600 dark:hover:text-indigo-400">
                  Home
                </Link>
              </li>
              <li>
                <Link to="/about" className="hover:text-indigo-600 dark:hover:text-indigo-400">
                  About
                </Link>
              </li>
              <li>
                <Link to="/features" className="hover:text-indigo-600 dark:hover:text-indigo-400">
                  Features
                </Link>
              </li>
              <li>
                <Link to="/how-it-works" className="hover:text-indigo-600 dark:hover:text-indigo-400">
                  How It Works
                </Link>
              </li>
              <li>
                <Link to="/faq" className="hover:text-indigo-600 dark:hover:text-indigo-400">
                  FAQ
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-900 dark:text-white">
              Account &amp; Legal
            </h3>
            <ul className="mt-3 space-y-2">
              <li>
                <Link to="/login" className="hover:text-indigo-600 dark:hover:text-indigo-400">
                  Student Login
                </Link>
              </li>
              <li>
                <Link to="/register" className="hover:text-indigo-600 dark:hover:text-indigo-400">
                  Create Account
                </Link>
              </li>
              <li>
                <Link to="/privacy" className="hover:text-indigo-600 dark:hover:text-indigo-400">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link to="/terms" className="hover:text-indigo-600 dark:hover:text-indigo-400">
                  Terms of Use
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-slate-200 pt-6 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400 sm:flex-row sm:items-center">
          <p>FindIt AI • Campus Lost &amp; Found Platform</p>
          <p>
            Need assistance? Coordinate through your campus lost &amp; found administrator
            after signing in.
          </p>
        </div>
      </div>
    </footer>
  )
}

export default PublicFooter
