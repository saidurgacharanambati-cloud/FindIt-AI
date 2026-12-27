import { Bell, CheckCheck, CheckCircle2, Radio } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import EmptyState from '../components/ui/EmptyState'
import { ListSkeleton } from '../components/ui/Skeleton'
import { useAuth } from '../context/useAuth'
import { useToast } from '../context/useToast'
import {
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/api'

function NotificationsPage() {
  const { realtimeTick, refreshUnreadCount } = useAuth()
  const { pushToast } = useToast()

  const [notifications, setNotifications] = useState([])
  const [filter, setFilter] = useState('all')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    fetchNotifications()
      .then((list) => {
        if (active) setNotifications(list)
      })
      .catch((err) => {
        if (!active) return
        pushToast({
          type: 'error',
          title: 'Load Failed',
          message: err.response?.data?.error || 'Unable to load notifications.',
        })
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [pushToast, realtimeTick])

  const handleMarkRead = async (id) => {
    try {
      await markNotificationRead(id)
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, read: true } : n)),
      )
      refreshUnreadCount()
    } catch {
      // ignore
    }
  }

  const handleMarkAllRead = async () => {
    try {
      await markAllNotificationsRead()
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
      refreshUnreadCount()
      pushToast({
        type: 'success',
        title: 'All Caught Up',
        message: 'All notifications marked as read.',
      })
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Action Failed',
        message: err.response?.data?.error || 'Unable to mark notifications read.',
      })
    }
  }

  const unreadTotal = notifications.filter((n) => !n.read).length
  const visible =
    filter === 'unread' ? notifications.filter((n) => !n.read) : notifications

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Notifications
          </h1>
          <p className="mt-1 flex items-center gap-2 text-sm text-slate-600 dark:text-slate-400">
            <Radio className="h-3.5 w-3.5 text-emerald-500" />
            Realtime alerts scoped privately to your account ({unreadTotal} unread)
          </p>
        </div>

        <div className="flex items-center gap-2">
          {['all', 'unread'].map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setFilter(mode)}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold capitalize ${
                filter === mode
                  ? 'bg-indigo-600 text-white'
                  : 'border border-slate-200 bg-white text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              {mode}
            </button>
          ))}

          {unreadTotal > 0 && (
            <button
              type="button"
              onClick={handleMarkAllRead}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-indigo-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-indigo-400"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              Mark all read
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <ListSkeleton count={4} />
      ) : visible.length > 0 ? (
        <div className="space-y-3">
          {visible.map((notif) => (
            <div
              key={notif.id}
              className={`flex flex-col justify-between gap-3 rounded-2xl border p-4 sm:flex-row sm:items-start ${
                notif.read
                  ? 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
                  : 'border-indigo-300 bg-indigo-50/70 dark:border-indigo-500/40 dark:bg-indigo-500/10'
              }`}
            >
              <div>
                <div className="flex items-center gap-2">
                  {!notif.read && (
                    <span className="h-2 w-2 rounded-full bg-indigo-600 dark:bg-indigo-400" />
                  )}
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                    {notif.title}
                  </h2>
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-medium uppercase text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                    {notif.type?.replace('_', ' ')}
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {notif.body}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-4 text-xs">
                  <span className="text-slate-400">
                    {notif.createdAt?.slice(0, 16).replace('T', ' ')}
                  </span>
                  {notif.itemId && (
                    <Link
                      to={`/items/${notif.itemId}`}
                      className="font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                    >
                      View Listing
                    </Link>
                  )}
                  {notif.claimId && (
                    <Link
                      to="/claims"
                      className="font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                    >
                      Open Claims
                    </Link>
                  )}
                </div>
              </div>

              {!notif.read && (
                <button
                  type="button"
                  onClick={() => handleMarkRead(notif.id)}
                  className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                >
                  <CheckCircle2 className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                  Mark as read
                </button>
              )}
            </div>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={Bell}
          title={filter === 'unread' ? 'No unread notifications' : 'No notifications yet'}
          description="You will be alerted here when AI detects matching campus items or claims are updated."
        />
      )}
    </div>
  )
}

export default NotificationsPage
