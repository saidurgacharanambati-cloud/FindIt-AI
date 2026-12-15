import { Navigate, useLocation } from 'react-router-dom'
import ConfigNotice from './ConfigNotice'
import { useAuth } from '../context/useAuth'

function ProtectedRoute({ children }) {
  const { user, loading, supabaseReady } = useAuth()
  const location = useLocation()

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center text-sm text-slate-400">
        Verifying session...
      </div>
    )
  }

  if (!supabaseReady) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12">
        <ConfigNotice
          title="Supabase Authentication Not Configured"
          message="Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in client/.env (and SUPABASE_URL / SUPABASE_SECRET_KEY in server/.env) to access protected routes."
        />
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/auth" replace state={{ from: location }} />
  }

  return children
}

export default ProtectedRoute
