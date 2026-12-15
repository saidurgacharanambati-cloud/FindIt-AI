import { asyncHandler } from '../middleware/error.middleware.js'
import { getAdminOverview } from '../services/admin.service.js'

export const getOverview = asyncHandler(async (_req, res) => {
  const overview = await getAdminOverview()
  res.status(200).json(overview)
})
