import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import AuthLayout from '../components/AuthLayout'
import { supabase } from '../config/supabase'

function AuthCallbackPage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const [status, setStatus] = useState('verifying')
  const [message, setMessage] = useState('Completing your verification...')

  useEffect(() => {
    let active = true

    async function handleCallback() {
      const errorDesc = searchParams.get('error_description') || searchParams.get('error')
      if (errorDesc) {
        if (active) {
          setStatus('error')
          setMessage('This verification link is invalid or has expired. Please request a new confirmation email or sign in.')
        }
        return
      }

      if (!supabase) {
        if (active) {
          setStatus('error')
          setMessage('Supabase client is not configured.')
        }
        return
      }

      const code = searchParams.get('code')
      const tokenHash = searchParams.get('token_hash')
      const type = searchParams.get('type') || 'email'

      try {
        if (code) {
          const { error } = await supabase.auth.exchangeCodeForSession(code)
          if (error) throw error
        } else if (tokenHash) {
          const { error } = await supabase.auth.verifyOtp({
            type,
            token_hash: tokenHash,
          })
          if (error) throw error
        } else {
          const { data } = await supabase.auth.getSession()
          if (!data?.session) {
            if (active) {
              setStatus('confirmed')
              setMessage('Email confirmation processed. You may now sign in to your account.')
            }
            return
          }
        }

        if (!active) return
        if (type === 'recovery') {
          navigate('/reset-password', { replace: true })
          return
        }
        setStatus('confirmed')
        setMessage('Your email has been verified. Redirecting to your dashboard...')
        setTimeout(() => {
          navigate('/dashboard', { replace: true })
        }, 1200)
      } catch {
        if (active) {
          setStatus('error')
          setMessage('Verification link expired or already used. Please sign in or request a new link.')
        }
      }
    }

    handleCallback()
    return () => {
      active = false
    }
  }, [searchParams, navigate])

  return (
    <AuthLayout title="Account Verification">
      <div className="space-y-4 py-2 text-center">
        {status === 'verifying' && (
          <>
            <Loader2 className="mx-auto h-8 w-8 animate-spin text-indigo-600" />
            <p className="text-sm text-slate-600 dark:text-slate-300">{message}</p>
          </>
        )}
        {status === 'confirmed' && (
          <>
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300">{message}</p>
            <Link
              to="/login"
              className="inline-block rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
            >
              Continue
            </Link>
          </>
        )}
        {status === 'error' && (
          <>
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-100 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400">
              <AlertCircle className="h-6 w-6" />
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300">{message}</p>
            <Link
              to="/login"
              className="inline-block rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
            >
              Back to Login
            </Link>
          </>
        )}
      </div>
    </AuthLayout>
  )
}

export default AuthCallbackPage
