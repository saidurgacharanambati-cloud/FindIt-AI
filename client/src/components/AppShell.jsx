import {
  Bell,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Compass,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  PlusCircle,
  Search,
  Settings,
  Shield,
  Sparkles,
  User,
  X,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/useAuth'
import {
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/api'
import ThemeToggle from './ui/ThemeToggle'

const SIDEBAR_LINKS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/explore', label: 'Explore Items', icon: Search },
  { to: '/map', label: 'Campus Map', icon: MapPin },
  { to: '/report', label: 'Report Item', icon: PlusCircle },
  { to: '/my-reports', label: 'My Reports', icon: FolderKanban },
  { to: '/ai-matches', label: 'AI Matches', icon: Sparkles },
  { to: '/claims', label: 'My Claims', icon: ClipboardList },
  { to: '/notifications', label: 'Notifications', icon: Bell, showBadge: true },
  { to: '/profile', label: 'My Profile', icon: User },
  { to: '/settings', label: 'Settings', icon: Settings },
]

const ROUTE_TITLES = [
  { prefix: '/dashboard', title: 'Dashboard', parent: 'Workspace' },
  { prefix: '/explore', title: 'Explore Items', parent: 'Discovery' },
  { prefix: '/map', title: 'Campus Map', parent: 'Discovery' },
  { prefix: '/report', title: 'Report Item', parent: 'Actions' },
  { prefix: '/my-reports', title: 'My Reports', parent: 'Workspace' },
  { prefix: '/ai-matches', title: 'AI Matches', parent: 'Intelligence' },
  { prefix: '/claims', title: 'My Claims', parent: 'Verification' },
  { prefix: '/notifications', title: 'Notifications', parent: 'Activity' },
  { prefix: '/profile', title: 'My Profile', parent: 'Account' },
  { prefix: '/settings', title: 'Settings', parent: 'Account' },
  { prefix: '/admin', title: 'Admin Console', parent: 'Administration' },
  { prefix: '/items/', title: 'Item Details', parent: 'Explore Items' },
]

function getInitials(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'CU'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

function AppShell() {
  const {
    user,
    profile,
    isAdmin,
    unreadCount,
    realtimeTick,
    refreshUnreadCount,
    logout,
  } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()

  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpenPath, setMobileOpenPath] = useState(null)
  const [notifOpenPath, setNotifOpenPath] = useState(null)
  const [profileOpenPath, setProfileOpenPath] = useState(null)
  const [recentNotifs, setRecentNotifs] = useState([])

  const mobileOpen = mobileOpenPath === location.pathname
  const notifOpen = notifOpenPath === location.pathname
  const profileOpen = profileOpenPath === location.pathname

  const notifRef = useRef(null)
  const profileRef = useRef(null)

  const displayName =
    profile?.name ||
    user?.user_metadata?.full_name ||
    user?.email?.split('@')[0] ||
    'Campus User'
  const initials = getInitials(displayName)

  const routeMeta =
    ROUTE_TITLES.find((entry) => location.pathname.startsWith(entry.prefix)) || {
      title: 'Workspace',
      parent: 'FindIt AI',
    }

  useEffect(() => {
    const handleOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpenPath(null)
      }
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileOpenPath(null)
      }
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [])

  useEffect(() => {
    if (!notifOpen || !user) return
    fetchNotifications()
      .then((list) => setRecentNotifs(list.slice(0, 6)))
      .catch(() => {})
  }, [notifOpen, user, realtimeTick])

  const handleMarkOneRead = async (id) => {
    try {
      await markNotificationRead(id)
      setRecentNotifs((prev) =>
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
      setRecentNotifs((prev) => prev.map((n) => ({ ...n, read: true })))
      refreshUnreadCount()
    } catch {
      // ignore
    }
  }

  const handleLogout = async () => {
    await logout()
    navigate('/', { replace: true })
  }

  const navItems = isAdmin
    ? [...SIDEBAR_LINKS, { to: '/admin', label: 'Admin Console', icon: Shield }]
    : SIDEBAR_LINKS

  const renderSidebarLinks = (isMobile = false) => (
    <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Workspace navigation">
      {navItems.map((item) => {
        const Icon = item.icon
        return (
          <NavLink
            key={item.to}
            to={item.to}
            title={collapsed && !isMobile ? item.label : undefined}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                isActive
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/80 dark:hover:text-white'
              } ${collapsed && !isMobile ? 'justify-center px-2' : ''}`
            }
          >
            <Icon className="h-4 w-4 shrink-0" />
            {(!collapsed || isMobile) && (
              <span className="flex-1 truncate">{item.label}</span>
            )}
            {item.showBadge && unreadCount > 0 && (!collapsed || isMobile) && (
              <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[11px] font-bold text-indigo-700 dark:bg-indigo-500/25 dark:text-indigo-200">
                {unreadCount}
              </span>
            )}
          </NavLink>
        )
      })}
    </nav>
  )

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden shrink-0 flex-col border-r border-slate-200 bg-white transition-all duration-200 dark:border-slate-800 dark:bg-slate-900 lg:flex ${
          collapsed ? 'w-20' : 'w-64'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-4 dark:border-slate-800">
          <Link
            to="/dashboard"
            className={`flex items-center gap-2.5 overflow-hidden ${
              collapsed ? 'mx-auto' : ''
            }`}
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white">
              <Compass className="h-5 w-5" />
            </span>
            {!collapsed && (
              <span className="truncate text-base font-bold tracking-tight text-slate-900 dark:text-white">
                FindIt AI
              </span>
            )}
          </Link>
          {!collapsed && (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          )}
        </div>

        {collapsed && (
          <div className="flex justify-center border-b border-slate-200 py-2 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              aria-label="Expand sidebar"
              title="Expand sidebar"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}

        {renderSidebarLinks(false)}

        <div className="border-t border-slate-200 p-3 dark:border-slate-800">
          <button
            type="button"
            onClick={handleLogout}
            title={collapsed ? 'Logout' : undefined}
            className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-rose-600 transition hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10 ${
              collapsed ? 'justify-center px-2' : ''
            }`}
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!collapsed && <span>Logout</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={() => setMobileOpenPath(null)}
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-white shadow-2xl dark:bg-slate-900">
            <div className="flex h-16 items-center justify-between border-b border-slate-200 px-4 dark:border-slate-800">
              <Link to="/dashboard" className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white">
                  <Compass className="h-5 w-5" />
                </span>
                <span className="text-base font-bold text-slate-900 dark:text-white">
                  FindIt AI
                </span>
              </Link>
              <button
                type="button"
                onClick={() => setMobileOpenPath(null)}
                aria-label="Close navigation menu"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {renderSidebarLinks(true)}
            <div className="border-t border-slate-200 p-3 dark:border-slate-800">
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10"
              >
                <LogOut className="h-4 w-4" />
                Logout
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/90 px-4 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/90 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpenPath(location.pathname)}
              aria-label="Open navigation menu"
              className="rounded-xl border border-slate-200 p-2 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:text-slate-200 dark:hover:bg-slate-800 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <div className="hidden items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400 sm:flex">
                <span>FindIt AI</span>
                <span>/</span>
                <span>{routeMeta.parent}</span>
              </div>
              <h2 className="truncate text-base font-bold text-slate-900 dark:text-white sm:text-lg">
                {routeMeta.title}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <ThemeToggle />

            {/* Notification Dropdown */}
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                onClick={() =>
                  setNotifOpenPath((prev) =>
                    prev === location.pathname ? null : location.pathname,
                  )
                }
                aria-label="Toggle notifications menu"
                aria-expanded={notifOpen}
                className="relative rounded-xl border border-slate-200 bg-white p-2 text-slate-700 shadow-xs transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 max-w-[90vw] rounded-2xl border border-slate-200 bg-white p-3 shadow-xl dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 dark:border-slate-800">
                    <span className="text-xs font-bold text-slate-900 dark:text-white">
                      Notifications ({unreadCount} unread)
                    </span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={handleMarkAllRead}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                      >
                        <CheckCheck className="h-3.5 w-3.5" />
                        Mark all read
                      </button>
                    )}
                  </div>

                  <div className="mt-2 max-h-72 space-y-2 overflow-y-auto">
                    {recentNotifs.length > 0 ? (
                      recentNotifs.map((n) => (
                        <div
                          key={n.id}
                          className={`rounded-xl border p-2.5 text-xs ${
                            n.read
                              ? 'border-slate-100 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-950/50'
                              : 'border-indigo-200 bg-indigo-50/70 dark:border-indigo-500/30 dark:bg-indigo-500/10'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="font-semibold text-slate-900 dark:text-white">
                              {n.title}
                            </p>
                            {!n.read && (
                              <button
                                type="button"
                                onClick={() => handleMarkOneRead(n.id)}
                                className="shrink-0 text-[10px] font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                              >
                                Read
                              </button>
                            )}
                          </div>
                          <p className="mt-1 line-clamp-2 text-slate-600 dark:text-slate-300">
                            {n.body}
                          </p>
                        </div>
                      ))
                    ) : (
                      <p className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                        No recent notifications.
                      </p>
                    )}
                  </div>

                  <div className="mt-2 border-t border-slate-100 pt-2 text-center dark:border-slate-800">
                    <Link
                      to="/notifications"
                      className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                    >
                      View all notifications
                    </Link>
                  </div>
                </div>
              )}
            </div>

            {/* Profile Dropdown */}
            <div className="relative" ref={profileRef}>
              <button
                type="button"
                onClick={() =>
                  setProfileOpenPath((prev) =>
                    prev === location.pathname ? null : location.pathname,
                  )
                }
                aria-expanded={profileOpen}
                className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-left shadow-xs transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600 text-xs font-bold text-white">
                  {initials}
                </span>
                <div className="hidden max-w-[140px] sm:block">
                  <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                    {displayName}
                  </p>
                  <p className="truncate text-[10px] capitalize text-slate-500 dark:text-slate-400">
                    {profile?.role || 'student'}
                  </p>
                </div>
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-56 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl dark:border-slate-800 dark:bg-slate-900">
                  <div className="border-b border-slate-100 px-3 py-2 dark:border-slate-800">
                    <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
                      {displayName}
                    </p>
                    <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                      {profile?.email || user?.email}
                    </p>
                  </div>
                  <div className="py-1">
                    <Link
                      to="/profile"
                      className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      <User className="h-3.5 w-3.5" />
                      My Profile
                    </Link>
                    <Link
                      to="/settings"
                      className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      <Settings className="h-3.5 w-3.5" />
                      Settings
                    </Link>
                    {isAdmin && (
                      <Link
                        to="/admin"
                        className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-amber-700 hover:bg-amber-50 dark:text-amber-300 dark:hover:bg-amber-500/10"
                      >
                        <Shield className="h-3.5 w-3.5" />
                        Admin Console
                      </Link>
                    )}
                  </div>
                  <div className="border-t border-slate-100 pt-1 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      Logout
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-7xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}

export default AppShell
