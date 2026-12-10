import { getAdminDb, getAdminMessaging } from '../config/firebaseAdmin.js'
import { HttpError } from '../middleware/error.middleware.js'

const NOTIFICATIONS_COLLECTION = 'notifications'
const USERS_COLLECTION = 'users'

function requireDb() {
  const db = getAdminDb()
  if (!db) {
    throw new HttpError(
      503,
      'Cloud Firestore is not configured on the server. Add Firebase Admin credentials in server/.env.',
    )
  }
  return db
}

export async function registerFcmToken(uid, token) {
  const db = requireDb()
  if (!token || typeof token !== 'string') {
    throw new HttpError(400, 'A valid FCM token is required.')
  }

  const userRef = db.collection(USERS_COLLECTION).doc(uid)
  const snapshot = await userRef.get()
  const existingTokens = snapshot.exists && Array.isArray(snapshot.data()?.fcmTokens)
    ? snapshot.data().fcmTokens
    : []

  if (!existingTokens.includes(token)) {
    await userRef.set(
      {
        fcmTokens: [...existingTokens.slice(-9), token],
        updatedAt: new Date().toISOString(),
      },
      { merge: true },
    )
  }

  return { registered: true }
}

export async function createAndSendNotification({
  userId,
  title,
  body,
  type = 'info',
  itemId = null,
  claimId = null,
}) {
  const db = getAdminDb()
  if (!db || !userId) return null

  const now = new Date().toISOString()
  const docRef = db.collection(NOTIFICATIONS_COLLECTION).doc()
  const payload = {
    id: docRef.id,
    userId,
    title,
    body,
    type,
    itemId,
    claimId,
    read: false,
    createdAt: now,
  }

  await docRef.set(payload)

  // Attempt FCM push if user has registered device tokens
  try {
    const messaging = getAdminMessaging()
    const userDoc = await db.collection(USERS_COLLECTION).doc(userId).get()
    const tokens = userDoc.exists ? userDoc.data()?.fcmTokens || [] : []

    if (messaging && tokens.length > 0) {
      const response = await messaging.sendEachForMulticast({
        tokens,
        notification: { title, body },
        data: {
          type: String(type),
          itemId: String(itemId || ''),
          claimId: String(claimId || ''),
        },
      })

      const invalidTokens = []
      response.responses.forEach((res, idx) => {
        if (!res.success) {
          invalidTokens.push(tokens[idx])
        }
      })

      if (invalidTokens.length > 0) {
        const validTokens = tokens.filter((t) => !invalidTokens.includes(t))
        await db.collection(USERS_COLLECTION).doc(userId).set(
          { fcmTokens: validTokens },
          { merge: true },
        )
      }
    }
  } catch (error) {
    console.warn('FCM dispatch skipped:', error.message)
  }

  return payload
}

export async function listUserNotifications(uid) {
  const db = requireDb()
  const snapshot = await db
    .collection(NOTIFICATIONS_COLLECTION)
    .where('userId', '==', uid)
    .get()

  return snapshot.docs
    .map((doc) => ({ id: doc.id, ...doc.data() }))
    .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
    .slice(0, 50)
}

export async function markNotificationRead(uid, notificationId) {
  const db = requireDb()
  const ref = db.collection(NOTIFICATIONS_COLLECTION).doc(notificationId)
  const doc = await ref.get()

  if (!doc.exists) {
    throw new HttpError(404, 'Notification not found.')
  }
  if (doc.data()?.userId !== uid) {
    throw new HttpError(403, 'Not authorized to update this notification.')
  }

  await ref.update({ read: true })
  return { id: notificationId, read: true }
}
