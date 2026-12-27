import { Building, Calendar, Loader2, Mail, Pencil, Shield, User } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useAuth } from '../context/useAuth'
import { useToast } from '../context/useToast'
import { fetchClaims, fetchItems, updateCurrentProfile } from '../services/api'

function ProfilePage() {
  const { user, profile, setProfile } = useAuth()
  const { pushToast } = useToast()

  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [stats, setStats] = useState({ reports: 0, recovered: 0, claims: 0 })
  const [form, setForm] = useState({
    fullName: '',
    collegeName: '',
    department: '',
    yearOfStudy: '',
  })

  const startEditing = () => {
    setForm({
      fullName: profile?.name || user?.user_metadata?.full_name || '',
      collegeName: profile?.collegeName || '',
      department: profile?.department || '',
      yearOfStudy: profile?.yearOfStudy || '',
    })
    setEditing(true)
  }

  useEffect(() => {
    if (!user?.id) return
    Promise.allSettled([
      fetchItems({ reporterId: user.id, limit: 100 }),
      fetchClaims(),
    ]).then(([itemsRes, claimsRes]) => {
      const itemsList = itemsRes.status === 'fulfilled' ? itemsRes.value : []
      const claimsData =
        claimsRes.status === 'fulfilled'
          ? claimsRes.value
          : { incoming: [], outgoing: [], recoveries: [] }
      setStats({
        reports: itemsList.length,
        recovered: Math.max(
          itemsList.filter((i) => i.status === 'resolved').length,
          claimsData.recoveries?.length || 0,
        ),
        claims:
          (claimsData.incoming?.length || 0) + (claimsData.outgoing?.length || 0),
      })
    })
  }, [user?.id])

  const displayName =
    profile?.name ||
    user?.user_metadata?.full_name ||
    user?.email?.split('@')[0] ||
    'Campus User'
  const initials = displayName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('')

  const handleSave = async (e) => {
    e.preventDefault()
    if (saving) return
    setSaving(true)
    try {
      const res = await updateCurrentProfile(form)
      setProfile(res.profile)
      setEditing(false)
      pushToast({
        type: 'success',
        title: 'Profile Updated',
        message: res.schemaMigrationPending
          ? 'Display name saved. Run additive migration 202612270001 to persist college/department columns.'
          : 'Your campus profile changes were saved.',
      })
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Update Failed',
        message: err.response?.data?.error || 'Could not update profile.',
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-2xs dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center sm:p-8">
        <div className="flex items-center gap-4">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-indigo-600 text-xl font-extrabold text-white shadow-sm">
            {initials || 'CU'}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold text-slate-900 dark:text-white sm:text-2xl">
                {displayName}
              </h1>
              <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold capitalize text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300">
                <Shield className="h-3 w-3" />
                {profile?.role || 'student'}
              </span>
            </div>
            <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              <Mail className="h-3.5 w-3.5" />
              {profile?.email || user?.email}
            </p>
            {(profile?.createdAt || user?.created_at) && (
              <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-400">
                <Calendar className="h-3.5 w-3.5" />
                Member since{' '}
                {(profile?.createdAt || user?.created_at)?.slice(0, 10)}
              </p>
            )}
          </div>
        </div>

        {!editing && (
          <button
            type="button"
            onClick={startEditing}
            className="inline-flex items-center gap-2 self-start rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-500"
          >
            <Pencil className="h-3.5 w-3.5" />
            Edit Profile
          </button>
        )}
      </div>

      {/* Personal Activity Statistics */}
      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total Reports Submitted
          </p>
          <p className="mt-1 text-2xl font-extrabold text-indigo-600 dark:text-indigo-400">
            {stats.reports}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Ownership Claims Involved
          </p>
          <p className="mt-1 text-2xl font-extrabold text-amber-600 dark:text-amber-400">
            {stats.claims}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Items Recovered
          </p>
          <p className="mt-1 text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">
            {stats.recovered}
          </p>
        </div>
      </section>

      {/* Profile Details / Editor */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
          <User className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
          Campus Details
        </h2>

        {editing ? (
          <form onSubmit={handleSave} className="mt-4 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Account Role (read-only)
                </label>
                <input
                  type="text"
                  disabled
                  value={profile?.role || 'student'}
                  className="w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2.5 text-sm capitalize text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  College / Institution (optional)
                </label>
                <input
                  type="text"
                  value={form.collegeName}
                  onChange={(e) => setForm({ ...form, collegeName: e.target.value })}
                  placeholder="e.g., School of Engineering"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Department (optional)
                </label>
                <input
                  type="text"
                  value={form.department}
                  onChange={(e) => setForm({ ...form, department: e.target.value })}
                  placeholder="e.g., Computer Science"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Year of Study (optional)
                </label>
                <input
                  type="text"
                  value={form.yearOfStudy}
                  onChange={(e) => setForm({ ...form, yearOfStudy: e.target.value })}
                  placeholder="e.g., 3rd Year"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Save Profile
              </button>
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
              >
                Cancel
              </button>
            </div>
          </form>
        ) : (
          <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
            <div className="rounded-xl bg-slate-50 p-3.5 dark:bg-slate-950">
              <dt className="text-xs text-slate-500 dark:text-slate-400">Email</dt>
              <dd className="mt-1 font-medium text-slate-900 dark:text-white">
                {profile?.email || user?.email}
              </dd>
            </div>
            <div className="rounded-xl bg-slate-50 p-3.5 dark:bg-slate-950">
              <dt className="text-xs text-slate-500 dark:text-slate-400">Role</dt>
              <dd className="mt-1 font-medium capitalize text-slate-900 dark:text-white">
                {profile?.role || 'student'}
              </dd>
            </div>
            <div className="rounded-xl bg-slate-50 p-3.5 dark:bg-slate-950">
              <dt className="flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                <Building className="h-3 w-3" />
                College / Institution
              </dt>
              <dd className="mt-1 font-medium text-slate-900 dark:text-white">
                {profile?.collegeName || 'Not specified'}
              </dd>
            </div>
            <div className="rounded-xl bg-slate-50 p-3.5 dark:bg-slate-950">
              <dt className="text-xs text-slate-500 dark:text-slate-400">
                Department &amp; Year
              </dt>
              <dd className="mt-1 font-medium text-slate-900 dark:text-white">
                {[profile?.department, profile?.yearOfStudy].filter(Boolean).join(' • ') ||
                  'Not specified'}
              </dd>
            </div>
          </dl>
        )}
      </section>
    </div>
  )
}

export default ProfilePage
