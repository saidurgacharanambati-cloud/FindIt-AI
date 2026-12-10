import { asyncHandler } from '../middleware/error.middleware.js'
import {
  createItem,
  deleteItem,
  getCampusStats,
  getItemById,
  listItems,
  updateItem,
} from '../services/items.service.js'

export const getStats = asyncHandler(async (_req, res) => {
  const stats = await getCampusStats()
  res.status(200).json({ stats })
})

export const getItems = asyncHandler(async (req, res) => {
  const items = await listItems({
    type: req.query.type,
    category: req.query.category,
    status: req.query.status,
    building: req.query.building,
    search: req.query.search,
    reporterId: req.query.reporterId,
    limit: req.query.limit,
  })

  res.status(200).json({ items })
})

export const getItem = asyncHandler(async (req, res) => {
  const item = await getItemById(req.params.id)
  res.status(200).json({ item })
})

export const postItem = asyncHandler(async (req, res) => {
  const result = await createItem(req.body, req.file, req.user)
  res.status(201).json(result)
})

export const patchItem = asyncHandler(async (req, res) => {
  const item = await updateItem(req.params.id, req.body, req.user.uid)
  res.status(200).json({ item })
})

export const removeItem = asyncHandler(async (req, res) => {
  const result = await deleteItem(req.params.id, req.user.uid)
  res.status(200).json(result)
})
