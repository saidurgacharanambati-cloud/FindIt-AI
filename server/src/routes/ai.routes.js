import { Router } from 'express'
import {
  analyzeItem,
  getMyMatches,
  matchItem,
  verifyClaimWithAI,
} from '../controllers/ai.controller.js'
import { requireAuth } from '../middleware/auth.middleware.js'
import { createDuplicateCooldown, createRateLimiter } from '../middleware/rateLimit.middleware.js'
import { uploadImage } from '../middleware/upload.middleware.js'

const router = Router()

const aiUserRateLimiter = createRateLimiter({
  windowMs: 5 * 60 * 1000,
  maxRequests: 20,
  message: 'AI rate limit reached. Please wait a few minutes before retrying.',
})

const matchItemCooldown = createDuplicateCooldown({
  cooldownMs: 15 * 1000,
  message: 'AI matching was recently triggered for this item. Please wait 15 seconds.',
})

router.use(requireAuth)
router.get('/matches', getMyMatches)
router.post('/analyze', aiUserRateLimiter, uploadImage.single('image'), analyzeItem)
router.post('/match/:itemId', aiUserRateLimiter, matchItemCooldown, matchItem)
router.post('/verify-claim/:claimId', aiUserRateLimiter, verifyClaimWithAI)

export default router
