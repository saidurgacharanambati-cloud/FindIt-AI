import { Router } from 'express'
import {
  getNotifications,
  readNotification,
  saveFcmToken,
} from '../controllers/notifications.controller.js'
import { requireAuth } from '../middleware/auth.middleware.js'

const router = Router()

router.use(requireAuth)
router.get('/', getNotifications)
router.patch('/:id/read', readNotification)
router.post('/fcm-token', saveFcmToken)

export default router
