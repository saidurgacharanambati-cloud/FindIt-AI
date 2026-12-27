import { asyncHandler } from '../middleware/error.middleware.js'
import {
  listUserNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/notification.service.js'

export const getNotifications = asyncHandler(async (req, res) => {
  const notifications = await listUserNotifications(req.user.id)
  res.status(200).json({ notifications })
})

export const readNotification = asyncHandler(async (req, res) => {
  const result = await markNotificationRead(req.user.id, req.params.id)
  res.status(200).json(result)
})

export const readAllNotifications = asyncHandler(async (req, res) => {
  const result = await markAllNotificationsRead(req.user.id)
  res.status(200).json(result)
})
