import { isGeminiConfigured } from '../config/gemini.js'
import { isSupabaseConfigured } from '../config/supabase.js'

/**
 * Health check controller returning server readiness and integration status flags.
 */
export function getHealthStatus(_req, res) {
  res.status(200).json({
    status: 'ok',
    service: 'findit-ai-server',
    integrations: {
      supabase: isSupabaseConfigured(),
      gemini: isGeminiConfigured(),
    },
    timestamp: new Date().toISOString(),
  })
}
