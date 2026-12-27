import { CheckCircle2, Loader2, Mail } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import AuthLayout from '../components/AuthLayout'
import ConfigNotice from '../components/ConfigNotice'
import { useAuth } from '../context/useAuth'

function ForgotPasswordPage() {
  const { supabaseReady, requestPasswordReset } = useAuth()
  const [email, setEmail] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (submitting) return
    setError('')

    if (!email.trim()) {
      setError('Enter your registered email address.')
      return
    }

    setSubmitting(true)
    try {
      await requestPasswordReset(email)
      // Non-enumerating confirmation regardless of account existence
      setSubmitted(true)
    } catch (err) {
      if (/rate limit|too many/i.test(err?.message || '')) {
        setError('Too many reset attempts. Please wait a few minutes and try again.')
      } else {
        setSubmitted(true)
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout
      title="Reset your password"
      subtitle="Enter your email address and we will send a recovery link if an account exists."
    >
      {!supabaseReady && (
        <div className="mb-5">
          <ConfigNotice
            title="Supabase Client Not Configured"
            message="Configure Supabase credentials in client/.env to enable password recovery."
          />
        </div>
      )}

      {submitted ? (
        <div className="space-y-4 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            If an account matches <strong>{email}</strong>, a password reset link has been
            dispatched. Open the link in your email to choose a new password.
          </p>
          <Link
            to="/login"
            className="inline-block w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
          >
            Return to Login
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200"
            >
              {error}
            </div>
          )}

          <div>
            <label
              htmlFor="forgot-email"
              className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Email address
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="forgot-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="student@university.edu"
                className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-3.5 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={!supabaseReady || submitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {submitting ? 'Sending link...' : 'Send Recovery Link'}
          </button>

          <p className="text-center text-xs text-slate-600 dark:text-slate-400">
            Remembered your password?{' '}
            <Link
              to="/login"
              className="font-semibold text-indigo-600 hover:text-indigo-500 dark:text-indigo-400"
            >
              Back to Login
            </Link>
          </p>
        </form>
      )}
    </AuthLayout>
  )
}

export default ForgotPasswordPage
