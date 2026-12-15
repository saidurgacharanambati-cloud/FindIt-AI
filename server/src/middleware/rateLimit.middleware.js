/**
 * Lightweight in-memory sliding-window rate limiter and cooldown guard
 * (no external paid services required).
 */
export function createRateLimiter({
  windowMs = 5 * 60 * 1000,
  maxRequests = 20,
  keyFn = (req) => req.user?.id || req.ip || 'anonymous',
  message = 'Too many requests. Please try again shortly.',
} = {}) {
  const buckets = new Map()

  return (req, res, next) => {
    const key = String(keyFn(req))
    const now = Date.now()
    const cutoff = now - windowMs

    const timestamps = (buckets.get(key) || []).filter((ts) => ts > cutoff)
    if (timestamps.length >= maxRequests) {
      const retryAfterSec = Math.max(1, Math.ceil((timestamps[0] + windowMs - now) / 1000))
      res.set('Retry-After', String(retryAfterSec))
      return res.status(429).json({ error: message })
    }

    timestamps.push(now)
    buckets.set(key, timestamps)

    // Periodic cleanup to avoid unbounded memory growth
    if (buckets.size > 1000) {
      for (const [entryKey, list] of buckets.entries()) {
        if (list.every((ts) => ts <= cutoff)) {
          buckets.delete(entryKey)
        }
      }
    }

    return next()
  }
}

/**
 * Prevents duplicate rapid triggers for the same resource key within cooldownMs.
 */
export function createDuplicateCooldown({
  cooldownMs = 15 * 1000,
  keyFn = (req) => `${req.user?.id || req.ip}:${req.params.itemId || req.path}`,
  message = 'Please wait before triggering another AI scan for this item.',
} = {}) {
  const lastSeen = new Map()

  return (req, res, next) => {
    const key = String(keyFn(req))
    const now = Date.now()
    const prev = lastSeen.get(key)

    if (prev && now - prev < cooldownMs) {
      const retryAfterSec = Math.max(1, Math.ceil((cooldownMs - (now - prev)) / 1000))
      res.set('Retry-After', String(retryAfterSec))
      return res.status(429).json({ error: message })
    }

    lastSeen.set(key, now)
    return next()
  }
}
