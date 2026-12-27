import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2, Lock } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import AuthLayout from '../components/AuthLayout'
import { supabase } from '../config/supabase'
import { useAuth } from '../context/useAuth'
import { evaluatePasswordStrength } from '../utils/authHelpers'

function ResetPasswordPage() {
  const { session, loading: authLoading, passwordRecoveryMode, updateUserPassword } =
    useAuth()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()

  const [checkingLink, setCheckingLink] = useState(true)
  const [linkError, setLinkError] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showNew, setShowNew] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [updated, setUpdated] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    async function verifyRecoveryContext() {
      const urlError =
        searchParams.get('error_description') || searchParams.get('error')
      if (urlError) {
        if (active) {
          setLinkError('This password reset link is invalid or has expired. Please request a new one.')
          setCheckingLink(false)
        }
        return
      }

      if (supabase) {
        const code = searchParams.get('code')
        const tokenHash = searchParams.get('token_hash')
        const type = searchParams.get('type')

        try {
          if (code) {
            const { error: exErr } = await supabase.auth.exchangeCodeForSession(code)
            if (exErr && active) {
              setLinkError('This recovery link has expired or was already used.')
            }
          } else if (tokenHash && type === 'recovery') {
            const { error: otpErr } = await supabase.auth.verifyOtp({
              type: 'recovery',
              token_hash: tokenHash,
            })
            if (otpErr && active) {
              setLinkError('This recovery link has expired or is invalid.')
            }
          }
        } catch {
          if (active) setLinkError('Unable to validate recovery link.')
        }
      }

      if (active) setCheckingLink(false)
    }

    verifyRecoveryContext()
    return () => {
      active = false
    }
  }, [searchParams])

  const strength = evaluatePasswordStrength(newPassword)
  const hasValidSession = Boolean(session || passwordRecoveryMode)

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (submitting) return
    setError('')

    if (newPassword.length < 6) {
      setError('New password must be at least 6 characters long.')
      return
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }

    setSubmitting(true)
    try {
      await updateUserPassword(newPassword)
      setUpdated(true)
    } catch (err) {
      setError(err?.message || 'Unable to update password. Please request a fresh recovery link.')
    } finally {
      setSubmitting(false)
    }
  }

  if (checkingLink || authLoading) {
    return (
      <AuthLayout title="Verifying recovery link">
        <div className="flex flex-col items-center gap-3 py-6 text-sm text-slate-500 dark:text-slate-400">
          <Loader2 className="h-7 w-7 animate-spin text-indigo-600" />
          <p>Validating your recovery session...</p>
        </div>
      </AuthLayout>
    )
  }

  if (updated) {
    return (
      <AuthLayout
        title="Password updated"
        subtitle="Your account password has been changed securely."
      >
        <div className="space-y-4 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            You can now continue to your FindIt AI dashboard using your new password.
          </p>
          <button
            type="button"
            onClick={() => navigate('/dashboard', { replace: true })}
            className="w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
          >
            Continue to Dashboard
          </button>
        </div>
      </AuthLayout>
    )
  }

  if (linkError || !hasValidSession) {
    return (
      <AuthLayout
        title="Recovery link expired or invalid"
        subtitle="Request a fresh password reset email to continue."
      >
        <div className="space-y-4 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-100 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400">
            <AlertCircle className="h-6 w-6" />
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {linkError ||
              'No active password recovery session was detected. Open the recovery link directly from your email or request a new one.'}
          </p>
          <div className="flex flex-col gap-2">
            <Link
              to="/forgot-password"
              className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
            >
              Request New Recovery Link
            </Link>
            <Link
              to="/login"
              className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Back to Login
            </Link>
          </div>
        </div>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout
      title="Choose a new password"
      subtitle="Enter a strong password for your FindIt AI account."
    >
      {error && (
        <div
          role="alert"
          className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200"
        >
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="reset-password"
            className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
          >
            New password
          </label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="reset-password"
              type={showNew ? 'text' : 'password'}
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="At least 6 characters"
              className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-10 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
            <button
              type="button"
              onClick={() => setShowNew((prev) => !prev)}
              aria-label={showNew ? 'Hide password' : 'Show password'}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
            >
              {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {newPassword && (
            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              Strength: <strong>{strength.label}</strong>
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="reset-confirm"
            className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
          >
            Confirm new password
          </label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="reset-confirm"
              type={showConfirm ? 'text' : 'password'}
              required
              minLength={6}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter new password"
              className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-10 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
            <button
              type="button"
              onClick={() => setShowConfirm((prev) => !prev)}
              aria-label={showConfirm ? 'Hide password' : 'Show password'}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
            >
              {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
        >
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
          {submitting ? 'Updating password...' : 'Update Password'}
        </button>
      </form>
    </AuthLayout>
  )
}

export default ResetPasswordPage
