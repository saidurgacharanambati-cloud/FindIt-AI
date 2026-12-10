import { cert, getApps, initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { getFirestore } from 'firebase-admin/firestore'
import { getMessaging } from 'firebase-admin/messaging'
import { getStorage } from 'firebase-admin/storage'

let initialized = false

function buildCredentialConfig() {
  if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    try {
      const parsed = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON)
      if (parsed.private_key) {
        parsed.private_key = parsed.private_key.replace(/\\n/g, '\n')
      }
      return parsed
    } catch (error) {
      console.error('Invalid FIREBASE_SERVICE_ACCOUNT_JSON:', error.message)
      return null
    }
  }

  const projectId = process.env.FIREBASE_PROJECT_ID
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL
  const privateKey = process.env.FIREBASE_PRIVATE_KEY

  if (!projectId || !clientEmail || !privateKey) {
    return null
  }

  return {
    projectId,
    clientEmail,
    privateKey: privateKey.replace(/\\n/g, '\n'),
  }
}

export function isFirebaseAdminConfigured() {
  return buildCredentialConfig() !== null
}

function ensureFirebaseAdmin() {
  if (initialized || getApps().length > 0) {
    initialized = true
    return true
  }

  const serviceAccount = buildCredentialConfig()
  if (!serviceAccount) {
    return false
  }

  const options = {
    credential: cert(serviceAccount),
  }

  if (process.env.FIREBASE_STORAGE_BUCKET) {
    options.storageBucket = process.env.FIREBASE_STORAGE_BUCKET
  }

  initializeApp(options)
  initialized = true
  return true
}

export function getAdminAuth() {
  if (!ensureFirebaseAdmin()) return null
  return getAuth()
}

export function getAdminDb() {
  if (!ensureFirebaseAdmin()) return null
  return getFirestore()
}

export function getAdminBucket() {
  if (!ensureFirebaseAdmin() || !process.env.FIREBASE_STORAGE_BUCKET) return null
  return getStorage().bucket()
}

export function getAdminMessaging() {
  if (!ensureFirebaseAdmin()) return null
  return getMessaging()
}
