import { asyncHandler } from '../middleware/error.middleware.js'
import {
  getAdminOverview,
  updateUserRole,
  upsertCampusLocation,
} from '../services/admin.service.js'

export const getOverview = asyncHandler(async (_req, res) => {
  const overview = await getAdminOverview()
  res.status(200).json(overview)
})

export const patchUserRole = asyncHandler(async (req, res) => {
  const user = await updateUserRole(req.params.id, req.body?.role, req.user)
  res.status(200).json({ user })
})

export const postLocation = asyncHandler(async (req, res) => {
  const result = await upsertCampusLocation(null, req.body, req.user)
  res.status(201).json(result)
})

export const patchLocation = asyncHandler(async (req, res) => {
  const result = await upsertCampusLocation(req.params.id, req.body, req.user)
  res.status(200).json(result)
})
