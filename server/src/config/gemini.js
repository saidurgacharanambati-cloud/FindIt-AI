import { GoogleGenAI } from '@google/genai'

export const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash'

let cachedClient = null

export function isGeminiConfigured() {
  return Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim())
}

export function getGeminiClient() {
  if (!isGeminiConfigured()) {
    return null
  }

  if (!cachedClient) {
    cachedClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY.trim(),
    })
  }

  return cachedClient
}
