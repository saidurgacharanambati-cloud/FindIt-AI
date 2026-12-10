import { Router } from 'express'
import { analyzeItem, matchItem, verifyClaimWithAI } from '../controllers/ai.controller.js'
import { optionalAuth, requireAuth } from '../middleware/auth.middleware.js'
import { uploadImage } from '../middleware/upload.middleware.js'

const router = Router()

router.post('/analyze', requireAuth, uploadImage.single('image'), analyzeItem)
router.post('/match/:itemId', optionalAuth, matchItem)
router.post('/verify-claim/:claimId', requireAuth, verifyClaimWithAI)

export default router
