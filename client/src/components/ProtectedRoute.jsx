import { Navigate, useLocation } from 'react-router-dom'
import ConfigNotice from './ConfigNotice'
import { useAuth } from '../context/useAuth'

function ProtectedRoute({ children }) {
  const { user, loading, supabaseReady } = useAuth()
  const location = useLocation()

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 dark:bg-slate-950">
        <div className="flex flex-col items-center gap-3 text-sm text-slate-500 dark:text-slate-400">
          <span className="h-8 w-8 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" />
          <span>Verifying session...</span>
        </div>
      </div>
    )
  }

  if (!supabaseReady) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12">
        <ConfigNotice
          title="Supabase Authentication Not Configured"
          message="Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in client/.env (and SUPABASE_URL / SUPABASE_SECRET_KEY in server/.env) to access authenticated routes."
        />
      </div>
    )
  }

  if (!user) {
    const target = `${location.pathname}${location.search || ''}`
    return <Navigate to="/login" replace state={{ from: target }} />
  }

  return children
}

export default ProtectedRoute
