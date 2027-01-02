import { Router } from 'express'
import { getOverview, patchUserRole } from '../controllers/admin.controller.js'
import { requireAdmin, requireAuth } from '../middleware/auth.middleware.js'

const router = Router()

router.use(requireAuth, requireAdmin)
router.get('/overview', getOverview)
router.patch('/users/:id/role', patchUserRole)

export default router
