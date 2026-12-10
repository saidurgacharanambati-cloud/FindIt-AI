import { Router } from 'express'
import { getClaims, patchClaim, postClaim } from '../controllers/claims.controller.js'
import { requireAuth } from '../middleware/auth.middleware.js'

const router = Router()

router.use(requireAuth)
router.get('/', getClaims)
router.post('/', postClaim)
router.patch('/:id', patchClaim)

export default router
