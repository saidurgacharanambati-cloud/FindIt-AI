import { HttpError, asyncHandler } from '../middleware/error.middleware.js'
import {
  analyzeItemWithGemini,
  evaluateClaimWithGemini,
  listAiMatchesForUser,
  rankItemMatches,
} from '../services/ai.service.js'
import { getClaimById, saveClaimAiAssessment } from '../services/claims.service.js'
import { getItemById, listOppositeOpenItems } from '../services/items.service.js'
import { assertStoragePathAccess } from '../services/storage.service.js'

const inFlightMatchScans = new Map()

export function assertCanMatchItem(targetItem, user) {
  if (!user?.id) {
    throw new HttpError(401, 'Authentication required.')
  }
  if (targetItem.reporterId !== user.id && user.role !== 'admin') {
    throw new HttpError(
      403,
      'Only the item reporter or an administrator can run AI matching for this item.',
    )
  }
}

export const analyzeItem = asyncHandler(async (req, res) => {
  let imageBase64 = null
  let mimeType = null
  let authorizedStoragePath = null

  if (req.file) {
    imageBase64 = req.file.buffer.toString('base64')
    mimeType = req.file.mimetype
  } else if (req.body?.imageBase64 && req.body?.mimeType) {
    imageBase64 = req.body.imageBase64
    mimeType = req.body.mimeType
  } else if (req.body?.storagePath) {
    // Validate & enforce ownership before downloading image or invoking Gemini
    authorizedStoragePath = await assertStoragePathAccess(req.body.storagePath, req.user)
  }

  const notes = req.body?.notes || req.body?.description || ''
  const analysis = await analyzeItemWithGemini({
    imageBase64,
    mimeType,
    storagePath: authorizedStoragePath,
    notes,
    user: req.user,
  })

  res.status(200).json({ analysis })
})

export const matchItem = asyncHandler(async (req, res) => {
  const targetItem = await getItemById(req.params.itemId, req.user)
  assertCanMatchItem(targetItem, req.user)

  const scanKey = `${req.user.id}:${targetItem.id}`
  let scanPromise = inFlightMatchScans.get(scanKey)

  if (!scanPromise) {
    scanPromise = (async () => {
      const candidates = await listOppositeOpenItems(targetItem)
      return rankItemMatches(targetItem, candidates)
    })().finally(() => {
      inFlightMatchScans.delete(scanKey)
    })

    inFlightMatchScans.set(scanKey, scanPromise)
  }

  const result = await scanPromise
  res.status(200).json({
    itemId: targetItem.id,
    ...result,
  })
})

export const verifyClaimWithAI = asyncHandler(async (req, res) => {
  const claim = await getClaimById(req.params.claimId, req.user)
  if (claim.ownerId !== req.user.id && req.user.role !== 'admin') {
    throw new HttpError(403, 'Only the item reporter or an administrator can run AI claim verification.')
  }

  const item = await getItemById(claim.itemId, req.user, {
    type: claim.itemType,
    includePrivateHints: true,
  })
  const assessment = await evaluateClaimWithGemini({ item, claim })
  await saveClaimAiAssessment(claim.id, assessment)

  res.status(200).json({
    claimId: claim.id,
    assessment,
  })
})

export const getMyMatches = asyncHandler(async (req, res) => {
  const matches = await listAiMatchesForUser(req.user)
  res.status(200).json({ matches })
})
