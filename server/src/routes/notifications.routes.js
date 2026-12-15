import { Router } from 'express'
import {
  getNotifications,
  readNotification,
} from '../controllers/notifications.controller.js'
import { requireAuth } from '../middleware/auth.middleware.js'

const router = Router()

router.use(requireAuth)
router.get('/', getNotifications)
router.patch('/:id/read', readNotification)

export default router
