import { asyncHandler } from '../middleware/error.middleware.js'
import { createClaim, listClaimsForUser, reviewClaim } from '../services/claims.service.js'

export const getClaims = asyncHandler(async (req, res) => {
  const claims = await listClaimsForUser(req.user.id, req.user)
  res.status(200).json(claims)
})

export const postClaim = asyncHandler(async (req, res) => {
  const claim = await createClaim(
    {
      itemId: req.body?.itemId,
      verificationAnswer: req.body?.verificationAnswer,
      message: req.body?.message,
    },
    req.user,
  )
  res.status(201).json({ claim })
})

export const patchClaim = asyncHandler(async (req, res) => {
  const claim = await reviewClaim(
    req.params.id,
    {
      status: req.body?.status,
      reviewerNote: req.body?.reviewerNote,
    },
    req.user,
  )
  res.status(200).json({ claim })
})
