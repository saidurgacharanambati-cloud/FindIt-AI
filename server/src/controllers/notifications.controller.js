import { asyncHandler } from '../middleware/error.middleware.js'
import {
  listUserNotifications,
  markNotificationRead,
  registerFcmToken,
} from '../services/notification.service.js'

export const getNotifications = asyncHandler(async (req, res) => {
  const notifications = await listUserNotifications(req.user.uid)
  res.status(200).json({ notifications })
})

export const readNotification = asyncHandler(async (req, res) => {
  const result = await markNotificationRead(req.user.uid, req.params.id)
  res.status(200).json(result)
})

export const saveFcmToken = asyncHandler(async (req, res) => {
  const result = await registerFcmToken(req.user.uid, req.body?.token)
  res.status(200).json(result)
})
