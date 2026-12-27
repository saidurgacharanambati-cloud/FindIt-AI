/**
 * Ensures post-auth redirects stay strictly inside the app and never jump to
 * external URLs or authentication utility screens.
 */
export function sanitizeRedirectPath(rawTarget, fallback = '/dashboard') {
  if (typeof rawTarget !== 'string') return fallback
  const trimmed = rawTarget.trim()
  if (
    !trimmed.startsWith('/') ||
    trimmed.startsWith('//') ||
    trimmed.startsWith('/\\') ||
    trimmed.startsWith('/login') ||
    trimmed.startsWith('/register') ||
    trimmed.startsWith('/forgot-password') ||
    trimmed.startsWith('/auth')
  ) {
    return fallback
  }
  return trimmed
}

/**
 * Evaluates password strength consistently with Supabase Auth (minimum 6 chars).
 */
export function evaluatePasswordStrength(password = '') {
  const value = String(password)
  const checks = {
    minLength: value.length >= 6,
    recommendedLength: value.length >= 8,
    hasUpperLower: /[a-z]/.test(value) && /[A-Z]/.test(value),
    hasNumber: /\d/.test(value),
    hasSymbol: /[^A-Za-z0-9]/.test(value),
  }

  let score = 0
  if (checks.minLength) score += 1
  if (checks.recommendedLength) score += 1
  if (checks.hasUpperLower) score += 1
  if (checks.hasNumber || checks.hasSymbol) score += 1

  const label =
    !value
      ? ''
      : !checks.minLength
        ? 'Too short (minimum 6 characters)'
        : score <= 1
          ? 'Weak'
          : score === 2
            ? 'Fair'
            : score === 3
              ? 'Good'
              : 'Strong'

  return { score, label, checks }
}
