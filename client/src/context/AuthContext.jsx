import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth'
import { useCallback, useEffect, useState } from 'react'
import {
  auth,
  googleProvider,
  isFirebaseConfigured,
  requestFcmToken,
} from '../config/firebase'
import {
  fetchNotifications,
  registerFcmToken,
  setAuthTokenProvider,
} from '../services/api'
import { AuthContext } from './useAuth'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(Boolean(isFirebaseConfigured && auth))
  const [unreadCount, setUnreadCount] = useState(0)

  const refreshUnreadCount = useCallback(async (currentUser) => {
    if (!currentUser) {
      setUnreadCount(0)
      return
    }
    try {
      const notifications = await fetchNotifications()
      setUnreadCount(notifications.filter((n) => !n.read).length)
    } catch {
      setUnreadCount(0)
    }
  }, [])

  useEffect(() => {
    setAuthTokenProvider(async () => {
      if (!auth?.currentUser) return null
      return auth.currentUser.getIdToken()
    })

    if (!isFirebaseConfigured || !auth) {
      return undefined
    }

    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser)
      setLoading(false)
      refreshUnreadCount(firebaseUser)
    })

    return unsubscribe
  }, [refreshUnreadCount])

  const signInWithGoogle = async () => {
    if (!auth || !googleProvider) {
      throw new Error('Firebase Authentication is not configured yet.')
    }
    const result = await signInWithPopup(auth, googleProvider)
    return result.user
  }

  const signInWithEmail = async (email, password) => {
    if (!auth) {
      throw new Error('Firebase Authentication is not configured yet.')
    }
    const result = await signInWithEmailAndPassword(auth, email, password)
    return result.user
  }

  const signUpWithEmail = async (displayName, email, password) => {
    if (!auth) {
      throw new Error('Firebase Authentication is not configured yet.')
    }
    const result = await createUserWithEmailAndPassword(auth, email, password)
    if (displayName?.trim()) {
      await updateProfile(result.user, { displayName: displayName.trim() })
    }
    return result.user
  }

  const logout = async () => {
    if (!auth) return
    await signOut(auth)
    setUnreadCount(0)
  }

  const enablePushNotifications = async () => {
    const token = await requestFcmToken()
    if (!token) {
      return { enabled: false, reason: 'FCM VAPID key missing or permission denied.' }
    }
    await registerFcmToken(token)
    return { enabled: true }
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        firebaseReady: isFirebaseConfigured,
        unreadCount,
        refreshUnreadCount: () => refreshUnreadCount(user),
        signInWithGoogle,
        signInWithEmail,
        signUpWithEmail,
        logout,
        enablePushNotifications,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}
