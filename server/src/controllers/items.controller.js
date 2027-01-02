import { asyncHandler } from '../middleware/error.middleware.js'
import {
  createItem,
  deleteItem,
  getCampusStats,
  getItemById,
  listItems,
  updateItem,
  updateRecoveryLocation,
} from '../services/items.service.js'

export const getStats = asyncHandler(async (_req, res) => {
  const stats = await getCampusStats()
  res.status(200).json({ stats })
})

export const getItems = asyncHandler(async (req, res) => {
  const items = await listItems(
    {
      type: req.query.type,
      category: req.query.category,
      status: req.query.status,
      building: req.query.building,
      search: req.query.search,
      reporterId: req.query.reporterId,
      dateFrom: req.query.dateFrom,
      dateTo: req.query.dateTo,
      sort: req.query.sort,
      limit: req.query.limit,
    },
    req.user,
  )

  res.status(200).json({ items })
})

export const getItem = asyncHandler(async (req, res) => {
  const item = await getItemById(req.params.id, req.user, {
    type: req.query.type,
  })
  res.status(200).json({ item })
})

export const postItem = asyncHandler(async (req, res) => {
  const result = await createItem(req.body, req.file, req.user)
  res.status(201).json(result)
})

export const patchItem = asyncHandler(async (req, res) => {
  const item = await updateItem(req.params.id, req.body, req.user)
  res.status(200).json({ item })
})

export const patchRecoveryLocation = asyncHandler(async (req, res) => {
  const result = await updateRecoveryLocation(req.params.id, req.body, req.user)
  res.status(200).json(result)
})

export const removeItem = asyncHandler(async (req, res) => {
  const result = await deleteItem(req.params.id, req.user)
  res.status(200).json(result)
})
