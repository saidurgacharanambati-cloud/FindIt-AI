import { isFirebaseAdminConfigured } from '../config/firebaseAdmin.js'
import { isGeminiConfigured } from '../config/gemini.js'

/**
 * Health check controller returning server readiness and integration status flags.
 */
export function getHealthStatus(_req, res) {
  res.status(200).json({
    status: 'ok',
    service: 'findit-ai-server',
    integrations: {
      firebaseAdmin: isFirebaseAdminConfigured(),
      gemini: isGeminiConfigured(),
    },
    timestamp: new Date().toISOString(),
  })
}
