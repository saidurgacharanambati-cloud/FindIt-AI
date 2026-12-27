import { Router } from 'express'
import {
  getOverview,
  patchLocation,
  patchUserRole,
  postLocation,
} from '../controllers/admin.controller.js'
import { requireAdmin, requireAuth } from '../middleware/auth.middleware.js'

const router = Router()

router.use(requireAuth, requireAdmin)
router.get('/overview', getOverview)
router.patch('/users/:id/role', patchUserRole)
router.post('/locations', postLocation)
router.patch('/locations/:id', patchLocation)

export default router
