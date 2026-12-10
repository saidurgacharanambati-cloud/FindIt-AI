import { getAdminDb } from '../config/firebaseAdmin.js'
import { HttpError } from '../middleware/error.middleware.js'
import { createAndSendNotification } from './notification.service.js'

const CLAIMS_COLLECTION = 'claims'
const ITEMS_COLLECTION = 'items'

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

export async function createClaim({ itemId, verificationAnswer, message }, user) {
  const db = requireDb()

  if (!itemId) {
    throw new HttpError(400, 'itemId is required.')
  }

  const itemDoc = await db.collection(ITEMS_COLLECTION).doc(itemId).get()
  if (!itemDoc.exists) {
    throw new HttpError(404, 'Item not found.')
  }

  const item = itemDoc.data()
  if (item.reporterId === user.uid) {
    throw new HttpError(400, 'You cannot submit a claim on your own listing.')
  }
  if (item.status === 'resolved') {
    throw new HttpError(400, 'This item has already been resolved.')
  }

  const existingSnapshot = await db
    .collection(CLAIMS_COLLECTION)
    .where('itemId', '==', itemId)
    .where('claimantId', '==', user.uid)
    .get()

  const hasPending = existingSnapshot.docs.some((doc) => doc.data().status === 'pending')
  if (hasPending) {
    throw new HttpError(409, 'You already have a pending claim for this item.')
  }

  const cleanAnswer = String(verificationAnswer || '').trim()
  const cleanMessage = String(message || '').trim()
  if (!cleanAnswer && !cleanMessage) {
    throw new HttpError(400, 'Provide verification details or a message for the reporter.')
  }

  const now = new Date().toISOString()
  const claimRef = db.collection(CLAIMS_COLLECTION).doc()

  const claim = {
    id: claimRef.id,
    itemId,
    itemTitle: item.title,
    itemType: item.type,
    ownerId: item.reporterId,
    ownerName: item.reporterName,
    claimantId: user.uid,
    claimantName: user.name,
    claimantEmail: user.email,
    verificationQuestion: item.verificationQuestion || '',
    verificationAnswer: cleanAnswer.slice(0, 500),
    message: cleanMessage.slice(0, 500),
    status: 'pending',
    reviewerNote: '',
    createdAt: now,
    updatedAt: now,
  }

  await claimRef.set(claim)

  await createAndSendNotification({
    userId: item.reporterId,
    title: 'New Claim Received',
    body: `${user.name} submitted a claim for "${item.title}".`,
    type: 'claim_received',
    itemId,
    claimId: claim.id,
  })

  return claim
}

export async function listClaimsForUser(uid) {
  const db = requireDb()

  const [incomingSnap, outgoingSnap] = await Promise.all([
    db.collection(CLAIMS_COLLECTION).where('ownerId', '==', uid).get(),
    db.collection(CLAIMS_COLLECTION).where('claimantId', '==', uid).get(),
  ])

  const sortByDateDesc = (a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')

  const incoming = incomingSnap.docs
    .map((doc) => ({ id: doc.id, ...doc.data() }))
    .sort(sortByDateDesc)

  const outgoing = outgoingSnap.docs
    .map((doc) => ({ id: doc.id, ...doc.data() }))
    .sort(sortByDateDesc)

  return { incoming, outgoing }
}

export async function getClaimById(claimId) {
  const db = requireDb()
  const doc = await db.collection(CLAIMS_COLLECTION).doc(claimId).get()
  if (!doc.exists) {
    throw new HttpError(404, 'Claim not found.')
  }
  return { id: doc.id, ...doc.data() }
}

export async function reviewClaim(claimId, { status, reviewerNote }, ownerUid) {
  const db = requireDb()

  if (!['approved', 'rejected'].includes(status)) {
    throw new HttpError(400, 'Status must be "approved" or "rejected".')
  }

  const claimRef = db.collection(CLAIMS_COLLECTION).doc(claimId)
  const claimDoc = await claimRef.get()
  if (!claimDoc.exists) {
    throw new HttpError(404, 'Claim not found.')
  }

  const claim = claimDoc.data()
  if (claim.ownerId !== ownerUid) {
    throw new HttpError(403, 'Only the item reporter can review this claim.')
  }
  if (claim.status !== 'pending') {
    throw new HttpError(400, `This claim has already been ${claim.status}.`)
  }

  const now = new Date().toISOString()
  const cleanNote = String(reviewerNote || '').trim().slice(0, 300)

  await claimRef.update({
    status,
    reviewerNote: cleanNote,
    updatedAt: now,
  })

  if (status === 'approved') {
    await db.collection(ITEMS_COLLECTION).doc(claim.itemId).update({
      status: 'resolved',
      resolvedByClaimId: claimId,
      updatedAt: now,
    })

    // Auto-reject any other pending claims for the resolved item
    const siblingClaims = await db
      .collection(CLAIMS_COLLECTION)
      .where('itemId', '==', claim.itemId)
      .get()

    await Promise.all(
      siblingClaims.docs
        .filter((doc) => doc.id !== claimId && doc.data().status === 'pending')
        .map((doc) =>
          doc.ref.update({
            status: 'rejected',
            reviewerNote: 'Another claim was approved for this item.',
            updatedAt: now,
          }),
        ),
    )
  }

  await createAndSendNotification({
    userId: claim.claimantId,
    title: status === 'approved' ? 'Claim Approved!' : 'Claim Update',
    body:
      status === 'approved'
        ? `Your claim for "${claim.itemTitle}" was approved. Contact ${claim.ownerName} (${claim.ownerEmail || 'via campus app'}) for handover.`
        : `Your claim for "${claim.itemTitle}" was declined.`,
    type: status === 'approved' ? 'claim_approved' : 'claim_rejected',
    itemId: claim.itemId,
    claimId,
  })

  return {
    ...claim,
    status,
    reviewerNote: cleanNote,
    updatedAt: now,
  }
}
