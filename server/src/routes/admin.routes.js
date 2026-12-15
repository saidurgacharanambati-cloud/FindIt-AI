import { Router } from 'express'
import { getOverview } from '../controllers/admin.controller.js'
import { requireAdmin, requireAuth } from '../middleware/auth.middleware.js'

const router = Router()

router.use(requireAuth, requireAdmin)
router.get('/overview', getOverview)

export default router
