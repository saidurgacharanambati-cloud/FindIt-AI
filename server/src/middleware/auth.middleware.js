import { getAdminAuth } from '../config/firebaseAdmin.js'

function extractBearerToken(req) {
  const header = req.headers.authorization || ''
  if (!header.startsWith('Bearer ')) return null
  const token = header.slice('Bearer '.length).trim()
  return token || null
}

/**
 * Enforces Firebase ID token verification for protected routes.
 */
export async function requireAuth(req, res, next) {
  const adminAuth = getAdminAuth()
  if (!adminAuth) {
    return res.status(503).json({
      error:
        'Firebase Admin is not configured on the server. Add credentials in server/.env to enable authentication.',
    })
  }

  const token = extractBearerToken(req)
  if (!token) {
    return res.status(401).json({ error: 'Missing Authorization Bearer token.' })
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token)
    req.user = {
      uid: decoded.uid,
      email: decoded.email || '',
      name: decoded.name || decoded.email?.split('@')[0] || 'Campus User',
      picture: decoded.picture || '',
    }
    return next()
  } catch {
    return res.status(401).json({ error: 'Invalid or expired authentication token.' })
  }
}

/**
 * Attaches user info when a valid Firebase token is present, without failing anonymous requests.
 */
export async function optionalAuth(req, _res, next) {
  const adminAuth = getAdminAuth()
  const token = extractBearerToken(req)

  if (!adminAuth || !token) {
    req.user = null
    return next()
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token)
    req.user = {
      uid: decoded.uid,
      email: decoded.email || '',
      name: decoded.name || decoded.email?.split('@')[0] || 'Campus User',
      picture: decoded.picture || '',
    }
  } catch {
    req.user = null
  }

  return next()
}
