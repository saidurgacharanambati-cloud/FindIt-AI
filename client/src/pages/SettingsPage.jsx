import { Bell, Eye, EyeOff, Loader2, Lock, LogOut, Moon, Shield, Sun } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/useAuth'
import { useTheme } from '../context/useTheme'
import { useToast } from '../context/useToast'
import { updateCurrentProfile } from '../services/api'

function SettingsPage() {
  const { user, profile, setProfile, updateUserPassword, logout } = useAuth()
  const { theme, setTheme } = useTheme()
  const { pushToast } = useToast()
  const navigate = useNavigate()

  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPass, setShowPass] = useState(false)
  const [changingPass, setChangingPass] = useState(false)

  const [localPrefs, setLocalPrefs] = useState(null)
  const [savingPrefs, setSavingPrefs] = useState(false)

  const prefs = localPrefs || {
    aiMatches: profile?.notificationPreferences?.aiMatches !== false,
    claimUpdates: profile?.notificationPreferences?.claimUpdates !== false,
    recoveryUpdates: profile?.notificationPreferences?.recoveryUpdates !== false,
  }

  const handlePasswordChange = async (e) => {
    e.preventDefault()
    if (changingPass) return

    if (newPassword.length < 6) {
      pushToast({
        type: 'error',
        title: 'Invalid Password',
        message: 'Password must be at least 6 characters.',
      })
      return
    }
    if (newPassword !== confirmPassword) {
      pushToast({
        type: 'error',
        title: 'Password Mismatch',
        message: 'New password and confirmation do not match.',
      })
      return
    }

    setChangingPass(true)
    try {
      await updateUserPassword(newPassword)
      setNewPassword('')
      setConfirmPassword('')
      pushToast({
        type: 'success',
        title: 'Password Changed',
        message: 'Your Supabase Auth password has been updated.',
      })
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Password Update Failed',
        message: err?.message || 'Re-authenticate and try again.',
      })
    } finally {
      setChangingPass(false)
    }
  }

  const handleTogglePref = async (key) => {
    const nextPrefs = { ...prefs, [key]: !prefs[key] }
    setLocalPrefs(nextPrefs)
    setSavingPrefs(true)
    try {
      const res = await updateCurrentProfile({
        fullName: profile?.name || user?.email?.split('@')[0] || 'Campus User',
        notificationPreferences: nextPrefs,
      })
      setProfile(res.profile)
      pushToast({
        type: 'success',
        title: 'Preferences Saved',
        message: res.schemaMigrationPending
          ? 'Run additive migration 202612270001 to persist notification preferences in Postgres.'
          : 'Notification preferences updated.',
      })
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Save Failed',
        message: err.response?.data?.error || 'Could not save preferences.',
      })
    } finally {
      setSavingPrefs(false)
    }
  }

  const handleLogout = async () => {
    await logout()
    navigate('/', { replace: true })
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
          Account Settings
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Customize theme appearance, manage password security, and control alerts.
        </p>
      </div>

      {/* Theme Appearance */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-base font-bold text-slate-900 dark:text-white">
          Appearance Theme
        </h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Saved locally across browser refreshes.
        </p>

        <div className="mt-4 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setTheme('light')}
            className={`flex items-center justify-center gap-2 rounded-xl border py-3 text-sm font-semibold transition ${
              theme === 'light'
                ? 'border-indigo-500 bg-indigo-50 text-indigo-700'
                : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300'
            }`}
          >
            <Sun className="h-4 w-4" />
            Light Mode
          </button>
          <button
            type="button"
            onClick={() => setTheme('dark')}
            className={`flex items-center justify-center gap-2 rounded-xl border py-3 text-sm font-semibold transition ${
              theme === 'dark'
                ? 'border-indigo-500 bg-indigo-500/15 text-indigo-300'
                : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300'
            }`}
          >
            <Moon className="h-4 w-4" />
            Dark Mode
          </button>
        </div>
      </section>

      {/* Change Password via Supabase Auth */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
          <Lock className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
          Change Password
        </h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Updates your credentials directly through Supabase Authentication.
        </p>

        <form onSubmit={handlePasswordChange} className="mt-4 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                New Password
              </label>
              <div className="relative">
                <input
                  type={showPass ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min. 6 characters"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 pr-10 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((p) => !p)}
                  aria-label="Toggle password visibility"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
                >
                  {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Confirm New Password
              </label>
              <input
                type={showPass ? 'text' : 'password'}
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={changingPass}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
          >
            {changingPass && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Update Password
          </button>
        </form>
      </section>

      {/* Notification Preferences */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
            <Bell className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            Notification Preferences
          </h2>
          {savingPrefs && (
            <span className="text-xs text-slate-400">Saving...</span>
          )}
        </div>

        <div className="mt-4 space-y-3">
          {[
            {
              key: 'aiMatches',
              label: 'AI Match Alerts',
              desc: 'Notify when a high-confidence lost/found match is detected.',
            },
            {
              key: 'claimUpdates',
              label: 'Ownership Claim Alerts',
              desc: 'Notify on new claims and claim review decisions.',
            },
            {
              key: 'recoveryUpdates',
              label: 'Recovery Confirmation Updates',
              desc: 'Notify when campus item handovers are recorded.',
            },
          ].map((item) => (
            <label
              key={item.key}
              className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950"
            >
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  {item.label}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {item.desc}
                </p>
              </div>
              <input
                type="checkbox"
                checked={prefs[item.key]}
                onChange={() => handleTogglePref(item.key)}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
            </label>
          ))}
        </div>
      </section>

      {/* Account & Privacy Info + Logout */}
      <section className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <Shield className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            Privacy &amp; Session
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Signed in as {profile?.email || user?.email} •{' '}
            <Link
              to="/privacy"
              className="font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
            >
              Read Privacy Policy
            </Link>
          </p>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center gap-2 self-start rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign Out
        </button>
      </section>
    </div>
  )
}

export default SettingsPage
