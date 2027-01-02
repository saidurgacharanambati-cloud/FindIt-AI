import { Router } from 'express'
import {
  getItem,
  getItems,
  getStats,
  patchItem,
  patchRecoveryLocation,
  postItem,
  removeItem,
} from '../controllers/items.controller.js'
import { optionalAuth, requireAuth } from '../middleware/auth.middleware.js'
import { uploadImage } from '../middleware/upload.middleware.js'

const router = Router()

router.get('/stats', getStats)
router.get('/', optionalAuth, getItems)
router.get('/:id', optionalAuth, getItem)
router.post('/', requireAuth, uploadImage.single('image'), postItem)
router.patch('/:id', requireAuth, patchItem)
router.patch('/:id/recovery-location', requireAuth, patchRecoveryLocation)
router.delete('/:id', requireAuth, removeItem)

export default router
