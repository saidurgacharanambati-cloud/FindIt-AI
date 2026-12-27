import { GoogleGenAI } from '@google/genai'

export const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash'

let cachedClient = null
let cachedApiKey = null

export function isGeminiConfigured() {
  const apiKey = process.env.GEMINI_API_KEY?.trim() || ''
  if (!apiKey) return false
  if (/^(your_|placeholder|changeme)/i.test(apiKey) || apiKey.includes('YOUR_')) {
    return false
  }
  return true
}

export function getGeminiClient() {
  if (!isGeminiConfigured()) {
    return null
  }

  const apiKey = process.env.GEMINI_API_KEY.trim()
  if (!cachedClient || cachedApiKey !== apiKey) {
    cachedClient = new GoogleGenAI({ apiKey })
    cachedApiKey = apiKey
  }

  return cachedClient
}
