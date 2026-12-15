import { Router } from 'express'
import { getCurrentProfile, updateCurrentProfile } from '../controllers/auth.controller.js'
import { requireAuth } from '../middleware/auth.middleware.js'

const router = Router()

router.use(requireAuth)
router.get('/me', getCurrentProfile)
router.patch('/me', updateCurrentProfile)

export default router
