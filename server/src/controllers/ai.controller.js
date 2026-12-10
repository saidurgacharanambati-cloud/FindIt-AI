import { HttpError, asyncHandler } from '../middleware/error.middleware.js'
import {
  analyzeItemWithGemini,
  evaluateClaimWithGemini,
  rankItemMatches,
} from '../services/ai.service.js'
import { getClaimById } from '../services/claims.service.js'
import { getItemById, listOppositeOpenItems } from '../services/items.service.js'

export const analyzeItem = asyncHandler(async (req, res) => {
  let imageBase64 = null
  let mimeType = null

  if (req.file) {
    imageBase64 = req.file.buffer.toString('base64')
    mimeType = req.file.mimetype
  } else if (req.body?.imageBase64 && req.body?.mimeType) {
    imageBase64 = req.body.imageBase64
    mimeType = req.body.mimeType
  }

  const notes = req.body?.notes || req.body?.description || ''
  const analysis = await analyzeItemWithGemini({ imageBase64, mimeType, notes })

  res.status(200).json({ analysis })
})

export const matchItem = asyncHandler(async (req, res) => {
  const targetItem = await getItemById(req.params.itemId)
  const candidates = await listOppositeOpenItems(targetItem)
  const result = await rankItemMatches(targetItem, candidates)

  res.status(200).json({
    itemId: targetItem.id,
    ...result,
  })
})

export const verifyClaimWithAI = asyncHandler(async (req, res) => {
  const claim = await getClaimById(req.params.claimId)
  if (claim.ownerId !== req.user.uid) {
    throw new HttpError(403, 'Only the item reporter can run AI claim verification.')
  }

  const item = await getItemById(claim.itemId)
  const assessment = await evaluateClaimWithGemini({ item, claim })

  res.status(200).json({
    claimId: claim.id,
    assessment,
  })
})
