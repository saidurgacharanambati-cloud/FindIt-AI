import { getAdminDb } from '../config/firebaseAdmin.js'
import { HttpError } from '../middleware/error.middleware.js'
import { ITEM_CATEGORIES, rankItemMatches } from './ai.service.js'
import { createAndSendNotification } from './notification.service.js'
import { uploadItemImageToStorage } from './storage.service.js'

const ITEMS_COLLECTION = 'items'
const VALID_TYPES = new Set(['lost', 'found'])
const VALID_STATUSES = new Set(['open', 'matched', 'resolved'])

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

function parseTags(rawTags) {
  if (Array.isArray(rawTags)) {
    return rawTags.map((t) => String(t).trim().toLowerCase()).filter(Boolean).slice(0, 10)
  }
  if (typeof rawTags === 'string') {
    return rawTags
      .split(',')
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean)
      .slice(0, 10)
  }
  return []
}

function parseCoordinates(lat, lng) {
  const parsedLat = Number(lat)
  const parsedLng = Number(lng)
  if (!Number.isFinite(parsedLat) || !Number.isFinite(parsedLng)) {
    return null
  }
  return { lat: parsedLat, lng: parsedLng }
}

export async function listItems(filters = {}) {
  const db = requireDb()
  let query = db.collection(ITEMS_COLLECTION)

  if (filters.type && VALID_TYPES.has(filters.type)) {
    query = query.where('type', '==', filters.type)
  }
  if (filters.status && VALID_STATUSES.has(filters.status)) {
    query = query.where('status', '==', filters.status)
  }
  if (filters.reporterId) {
    query = query.where('reporterId', '==', filters.reporterId)
  }

  const snapshot = await query.get()
  let items = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }))

  if (filters.category && filters.category !== 'All') {
    items = items.filter((item) => item.category === filters.category)
  }

  if (filters.building && filters.building !== 'All') {
    items = items.filter(
      (item) => (item.building || '').toLowerCase() === filters.building.toLowerCase(),
    )
  }

  if (filters.search && filters.search.trim()) {
    const q = filters.search.trim().toLowerCase()
    items = items.filter((item) => {
      const haystack = [
        item.title,
        item.description,
        item.category,
        item.color,
        item.brand,
        item.locationName,
        item.building,
        ...(item.tags || []),
      ]
        .join(' ')
        .toLowerCase()
      return haystack.includes(q)
    })
  }

  items.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))

  const limit = Math.min(100, Math.max(1, Number(filters.limit) || 50))
  return items.slice(0, limit)
}

export async function getCampusStats() {
  const db = getAdminDb()
  if (!db) {
    return {
      configured: false,
      total: 0,
      lostOpen: 0,
      foundOpen: 0,
      resolved: 0,
    }
  }

  const snapshot = await db.collection(ITEMS_COLLECTION).get()
  let lostOpen = 0
  let foundOpen = 0
  let resolved = 0

  snapshot.docs.forEach((doc) => {
    const data = doc.data()
    if (data.status === 'resolved') {
      resolved += 1
    } else if (data.type === 'lost') {
      lostOpen += 1
    } else if (data.type === 'found') {
      foundOpen += 1
    }
  })

  return {
    configured: true,
    total: snapshot.size,
    lostOpen,
    foundOpen,
    resolved,
  }
}

export async function getItemById(id) {
  const db = requireDb()
  const doc = await db.collection(ITEMS_COLLECTION).doc(id).get()
  if (!doc.exists) {
    throw new HttpError(404, 'Item not found.')
  }
  return { id: doc.id, ...doc.data() }
}

export async function listOppositeOpenItems(item) {
  const oppositeType = item.type === 'lost' ? 'found' : 'lost'
  const items = await listItems({ type: oppositeType, status: 'open', limit: 40 })
  return items.filter((candidate) => candidate.id !== item.id)
}

export async function createItem(body, file, user) {
  const db = requireDb()

  const type = String(body.type || '').toLowerCase()
  if (!VALID_TYPES.has(type)) {
    throw new HttpError(400, 'Item type must be "lost" or "found".')
  }

  const title = String(body.title || '').trim()
  const description = String(body.description || '').trim()
  if (!title || !description) {
    throw new HttpError(400, 'Title and description are required.')
  }

  const category = ITEM_CATEGORIES.includes(body.category) ? body.category : 'Other'
  const docRef = db.collection(ITEMS_COLLECTION).doc()
  const now = new Date().toISOString()

  let imageUrl = typeof body.imageUrl === 'string' ? body.imageUrl.trim() : ''
  let storagePath = ''

  if (file) {
    const uploaded = await uploadItemImageToStorage(file, docRef.id)
    if (uploaded) {
      imageUrl = uploaded.imageUrl
      storagePath = uploaded.storagePath
    }
  }

  const coordinates = parseCoordinates(body.lat, body.lng)

  const newItem = {
    id: docRef.id,
    type,
    status: 'open',
    title: title.slice(0, 100),
    description: description.slice(0, 1000),
    category,
    color: String(body.color || '').trim().slice(0, 50),
    brand: String(body.brand || '').trim().slice(0, 60),
    tags: parseTags(body.tags),
    building: String(body.building || '').trim().slice(0, 80),
    locationName: String(body.locationName || '').trim().slice(0, 120),
    coordinates,
    eventDate: String(body.eventDate || now.slice(0, 10)),
    verificationQuestion: String(body.verificationQuestion || '').trim().slice(0, 220),
    imageUrl,
    storagePath,
    reporterId: user.uid,
    reporterName: user.name,
    reporterEmail: user.email,
    createdAt: now,
    updatedAt: now,
  }

  await docRef.set(newItem)

  // Notify owners of high-confidence opposite-type matches without blocking creation on AI errors
  let initialMatches = []
  try {
    const candidates = await listOppositeOpenItems(newItem)
    const { matches } = await rankItemMatches(newItem, candidates)
    initialMatches = matches

    const topMatches = matches.filter((m) => m.matchScore >= 70).slice(0, 3)
    await Promise.all(
      topMatches.map((match) =>
        createAndSendNotification({
          userId: match.item.reporterId,
          title: `Potential AI Match (${match.matchScore}%)`,
          body: `A ${newItem.type} "${newItem.title}" matches your ${match.item.type} "${match.item.title}".`,
          type: 'ai_match',
          itemId: newItem.id,
        }),
      ),
    )
  } catch (error) {
    console.warn('Post-create AI matching skipped:', error.message)
  }

  return { item: newItem, initialMatches }
}

export async function updateItem(id, updates, userId) {
  const db = requireDb()
  const ref = db.collection(ITEMS_COLLECTION).doc(id)
  const doc = await ref.get()

  if (!doc.exists) {
    throw new HttpError(404, 'Item not found.')
  }

  const current = doc.data()
  if (current.reporterId !== userId) {
    throw new HttpError(403, 'Only the item reporter can update this listing.')
  }

  const allowedUpdates = {}
  if (updates.status && VALID_STATUSES.has(updates.status)) {
    allowedUpdates.status = updates.status
  }
  if (typeof updates.title === 'string' && updates.title.trim()) {
    allowedUpdates.title = updates.title.trim().slice(0, 100)
  }
  if (typeof updates.description === 'string' && updates.description.trim()) {
    allowedUpdates.description = updates.description.trim().slice(0, 1000)
  }
  if (updates.category && ITEM_CATEGORIES.includes(updates.category)) {
    allowedUpdates.category = updates.category
  }
  if (typeof updates.locationName === 'string') {
    allowedUpdates.locationName = updates.locationName.trim().slice(0, 120)
  }
  if (typeof updates.building === 'string') {
    allowedUpdates.building = updates.building.trim().slice(0, 80)
  }

  allowedUpdates.updatedAt = new Date().toISOString()

  await ref.update(allowedUpdates)
  return { id, ...current, ...allowedUpdates }
}

export async function deleteItem(id, userId) {
  const db = requireDb()
  const ref = db.collection(ITEMS_COLLECTION).doc(id)
  const doc = await ref.get()

  if (!doc.exists) {
    throw new HttpError(404, 'Item not found.')
  }
  if (doc.data()?.reporterId !== userId) {
    throw new HttpError(403, 'Only the item reporter can delete this listing.')
  }

  await ref.delete()
  return { deleted: true, id }
}
