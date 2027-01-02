import { asyncHandler } from '../middleware/error.middleware.js'
import { getAdminOverview, updateUserRole } from '../services/admin.service.js'

export const getOverview = asyncHandler(async (_req, res) => {
  const overview = await getAdminOverview()
  res.status(200).json(overview)
})

export const patchUserRole = asyncHandler(async (req, res) => {
  const user = await updateUserRole(req.params.id, req.body?.role, req.user)
  res.status(200).json({ user })
})
