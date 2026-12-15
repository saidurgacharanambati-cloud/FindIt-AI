import { useCallback, useEffect, useState } from 'react'
import { isSupabaseConfigured, supabase } from '../config/supabase'
import {
  fetchCurrentProfile,
  fetchNotifications,
  setAuthTokenProvider,
} from '../services/api'
import { AuthContext } from './useAuth'

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(Boolean(isSupabaseConfigured && supabase))
  const [unreadCount, setUnreadCount] = useState(0)
  const [realtimeTick, setRealtimeTick] = useState(0)

  const syncUserContext = useCallback(async (currentUser) => {
    if (!currentUser) {
      setProfile(null)
      setUnreadCount(0)
      return
    }

    const [profileRes, notifRes] = await Promise.allSettled([
      fetchCurrentProfile(),
      fetchNotifications(),
    ])

    if (profileRes.status === 'fulfilled') {
      setProfile(profileRes.value)
    } else {
      setProfile({
        id: currentUser.id,
        email: currentUser.email || '',
        name:
          currentUser.user_metadata?.full_name ||
          currentUser.email?.split('@')[0] ||
          'Campus User',
        role: 'student',
      })
    }

    if (notifRes.status === 'fulfilled') {
      setUnreadCount(notifRes.value.filter((n) => !n.read).length)
    } else {
      setUnreadCount(0)
    }
  }, [])

  const refreshUnreadCount = useCallback(async () => {
    if (!user) {
      setUnreadCount(0)
      return
    }
    try {
      const notifications = await fetchNotifications()
      setUnreadCount(notifications.filter((n) => !n.read).length)
    } catch {
      // ignore if backend unavailable
    }
  }, [user])

  useEffect(() => {
    setAuthTokenProvider(async () => {
      if (!supabase) return null
      const { data } = await supabase.auth.getSession()
      return data.session?.access_token || null
    })

    if (!isSupabaseConfigured || !supabase) {
      return undefined
    }

    let mounted = true

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!mounted) return
        const nextSession = data.session || null
        setSession(nextSession)
        setUser(nextSession?.user || null)
        setLoading(false)
        syncUserContext(nextSession?.user || null)
      })
      .catch(() => {
        if (mounted) setLoading(false)
      })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession || null)
      setUser(nextSession?.user || null)
      setLoading(false)
      syncUserContext(nextSession?.user || null)
    })

    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [syncUserContext])

  // Subscribe to Supabase Realtime notifications for the signed-in user
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase || !user?.id) {
      return undefined
    }

    const channel = supabase
      .channel(`notifications:${user.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${user.id}`,
        },
        () => {
          setRealtimeTick((prev) => prev + 1)
          refreshUnreadCount()
        },
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [user?.id, refreshUnreadCount])

  const signInWithGoogle = async () => {
    if (!supabase) {
      throw new Error('Supabase Authentication is not configured yet.')
    }
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/dashboard`,
      },
    })
    if (error) throw error
    return data
  }

  const signInWithEmail = async (email, password) => {
    if (!supabase) {
      throw new Error('Supabase Authentication is not configured yet.')
    }
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    })
    if (error) throw error
    return data.user
  }

  const signUpWithEmail = async (displayName, email, password) => {
    if (!supabase) {
      throw new Error('Supabase Authentication is not configured yet.')
    }
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: displayName?.trim() || '',
        },
      },
    })
    if (error) throw error
    return data
  }

  const logout = async () => {
    if (!supabase) return
    await supabase.auth.signOut()
    setSession(null)
    setUser(null)
    setProfile(null)
    setUnreadCount(0)
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        profile,
        isAdmin: profile?.role === 'admin',
        loading,
        supabaseReady: isSupabaseConfigured,
        unreadCount,
        realtimeTick,
        refreshUnreadCount,
        signInWithGoogle,
        signInWithEmail,
        signUpWithEmail,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}
