import { Router } from 'express'
import {
  getNotifications,
  readAllNotifications,
  readNotification,
} from '../controllers/notifications.controller.js'
import { requireAuth } from '../middleware/auth.middleware.js'

const router = Router()

router.use(requireAuth)
router.get('/', getNotifications)
router.patch('/read-all', readAllNotifications)
router.patch('/:id/read', readNotification)

export default router
