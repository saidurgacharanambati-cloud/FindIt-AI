import { GEMINI_MODEL, getGeminiClient, isGeminiConfigured } from '../config/gemini.js'
import { HttpError } from '../middleware/error.middleware.js'

export const ITEM_CATEGORIES = [
  'Electronics',
  'ID & Cards',
  'Keys',
  'Bags & Wallets',
  'Books & Notes',
  'Accessories',
  'Clothing',
  'Other',
]

function safeParseJson(rawText) {
  if (!rawText) return null
  const cleaned = rawText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```$/i, '')
    .trim()
  try {
    return JSON.parse(cleaned)
  } catch {
    return null
  }
}

function normalizeCategory(category) {
  if (!category) return 'Other'
  const match = ITEM_CATEGORIES.find(
    (entry) => entry.toLowerCase() === String(category).trim().toLowerCase(),
  )
  return match || 'Other'
}

/**
 * Uses Gemini multimodal generation to extract structured lost/found metadata
 * from an item image and/or user notes.
 */
export async function analyzeItemWithGemini({ imageBase64, mimeType, notes }) {
  const client = getGeminiClient()
  if (!client || !isGeminiConfigured()) {
    throw new HttpError(
      503,
      'Gemini API is not configured on the server. Add GEMINI_API_KEY in server/.env.',
    )
  }

  if (!imageBase64 && (!notes || !notes.trim())) {
    throw new HttpError(400, 'Provide an item image or description notes to analyze.')
  }

  const prompt = `You are an AI assistant for FindIt AI, a college campus Lost & Found platform.
Analyze the provided item image and/or notes, and return ONLY valid JSON with this exact schema:
{
  "title": "concise 2-6 word item title",
  "category": "one of: ${ITEM_CATEGORIES.join(', ')}",
  "color": "primary color(s)",
  "brand": "brand or model if visible/mentioned, else Unknown",
  "condition": "brief condition note (e.g., Good, Scratched, New)",
  "distinctiveFeatures": ["short visual/identifying detail 1", "detail 2"],
  "suggestedTags": ["lowercase-tag-1", "tag-2", "tag-3", "tag-4"],
  "description": "clear 2-3 sentence campus lost/found listing description without inventing unseen facts",
  "verificationQuestion": "one smart ownership verification question a genuine owner could answer"
}

User notes: ${notes?.trim() || 'None provided'}`

  const parts = [{ text: prompt }]
  if (imageBase64 && mimeType) {
    parts.push({
      inlineData: {
        data: imageBase64,
        mimeType,
      },
    })
  }

  const response = await client.models.generateContent({
    model: GEMINI_MODEL,
    contents: [{ role: 'user', parts }],
    config: {
      responseMimeType: 'application/json',
      temperature: 0.2,
    },
  })

  const parsed = safeParseJson(response.text)
  if (!parsed) {
    throw new HttpError(502, 'Gemini returned an unexpected response format.')
  }

  return {
    title: String(parsed.title || 'Campus Item').slice(0, 80),
    category: normalizeCategory(parsed.category),
    color: String(parsed.color || 'Unspecified').slice(0, 40),
    brand: String(parsed.brand || 'Unknown').slice(0, 50),
    condition: String(parsed.condition || 'Unspecified').slice(0, 40),
    distinctiveFeatures: Array.isArray(parsed.distinctiveFeatures)
      ? parsed.distinctiveFeatures.map(String).slice(0, 5)
      : [],
    suggestedTags: Array.isArray(parsed.suggestedTags)
      ? parsed.suggestedTags.map((tag) => String(tag).toLowerCase().trim()).filter(Boolean).slice(0, 8)
      : [],
    description: String(parsed.description || '').slice(0, 500),
    verificationQuestion: String(parsed.verificationQuestion || '').slice(0, 200),
  }
}

function summarizeItemForMatching(item) {
  return {
    id: item.id,
    type: item.type,
    title: item.title,
    category: item.category,
    color: item.color || '',
    brand: item.brand || '',
    description: item.description || '',
    tags: item.tags || [],
    locationName: item.locationName || '',
    building: item.building || '',
    createdAt: item.createdAt || '',
  }
}

function computeHeuristicMatches(targetItem, candidateItems) {
  const targetTokens = new Set(
    [targetItem.title, targetItem.description, targetItem.color, targetItem.brand, ...(targetItem.tags || [])]
      .join(' ')
      .toLowerCase()
      .split(/\W+/)
      .filter((word) => word.length > 2),
  )

  return candidateItems
    .map((candidate) => {
      let score = 0
      const reasons = []

      if (candidate.category === targetItem.category) {
        score += 35
        reasons.push(`Same category (${candidate.category})`)
      }

      if (
        candidate.building &&
        targetItem.building &&
        candidate.building.toLowerCase() === targetItem.building.toLowerCase()
      ) {
        score += 20
        reasons.push(`Same campus area (${candidate.building})`)
      }

      const candidateTokens = [
        candidate.title,
        candidate.description,
        candidate.color,
        candidate.brand,
        ...(candidate.tags || []),
      ]
        .join(' ')
        .toLowerCase()
        .split(/\W+/)
        .filter((word) => word.length > 2)

      const shared = [...new Set(candidateTokens.filter((token) => targetTokens.has(token)))]
      if (shared.length > 0) {
        score += Math.min(45, shared.length * 12)
        reasons.push(`Matching keywords: ${shared.slice(0, 4).join(', ')}`)
      }

      const cappedScore = Math.min(95, score)
      return {
        itemId: candidate.id,
        matchScore: cappedScore,
        confidence: cappedScore >= 75 ? 'high' : cappedScore >= 50 ? 'medium' : 'low',
        reason: reasons.join('; ') || 'Partial attribute overlap',
        item: candidate,
      }
    })
    .filter((entry) => entry.matchScore >= 35)
    .sort((a, b) => b.matchScore - a.matchScore)
    .slice(0, 5)
}

/**
 * Ranks opposite-type open items for semantic similarity using Gemini,
 * falling back to deterministic keyword scoring if Gemini is not configured.
 */
export async function rankItemMatches(targetItem, candidateItems) {
  if (!candidateItems || candidateItems.length === 0) {
    return { matches: [], source: 'none' }
  }

  const client = getGeminiClient()
  if (!client || !isGeminiConfigured()) {
    return {
      matches: computeHeuristicMatches(targetItem, candidateItems),
      source: 'heuristic',
    }
  }

  const slicedCandidates = candidateItems.slice(0, 25)
  const prompt = `You are a matching engine for FindIt AI, a college campus Lost & Found platform.
Compare the TARGET item against the CANDIDATE opposite-type items and return the top potential matches (score >= 40, up to 5 items).
Return ONLY valid JSON:
{
  "matches": [
    {
      "itemId": "candidate id",
      "matchScore": 85,
      "confidence": "high | medium | low",
      "reason": "1-2 sentence explanation of why these items may match"
    }
  ]
}

TARGET ITEM:
${JSON.stringify(summarizeItemForMatching(targetItem), null, 2)}

CANDIDATE ITEMS:
${JSON.stringify(slicedCandidates.map(summarizeItemForMatching), null, 2)}`

  try {
    const response = await client.models.generateContent({
      model: GEMINI_MODEL,
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      config: {
        responseMimeType: 'application/json',
        temperature: 0.1,
      },
    })

    const parsed = safeParseJson(response.text)
    if (!parsed || !Array.isArray(parsed.matches)) {
      return {
        matches: computeHeuristicMatches(targetItem, slicedCandidates),
        source: 'heuristic',
      }
    }

    const candidateMap = new Map(slicedCandidates.map((item) => [item.id, item]))
    const enriched = parsed.matches
      .map((match) => {
        const candidate = candidateMap.get(match.itemId)
        if (!candidate) return null
        const score = Math.max(0, Math.min(100, Number(match.matchScore) || 0))
        return {
          itemId: match.itemId,
          matchScore: score,
          confidence:
            match.confidence === 'high' || match.confidence === 'medium' || match.confidence === 'low'
              ? match.confidence
              : score >= 75
                ? 'high'
                : score >= 50
                  ? 'medium'
                  : 'low',
          reason: String(match.reason || 'AI semantic similarity match'),
          item: candidate,
        }
      })
      .filter((entry) => entry && entry.matchScore >= 40)
      .sort((a, b) => b.matchScore - a.matchScore)
      .slice(0, 5)

    return { matches: enriched, source: 'gemini' }
  } catch (error) {
    console.warn('Gemini matching failed, falling back to heuristic:', error.message)
    return {
      matches: computeHeuristicMatches(targetItem, slicedCandidates),
      source: 'heuristic',
    }
  }
}

/**
 * Evaluates a claimant's verification answer against the item's details using Gemini.
 */
export async function evaluateClaimWithGemini({ item, claim }) {
  const client = getGeminiClient()
  if (!client || !isGeminiConfigured()) {
    throw new HttpError(
      503,
      'Gemini API is not configured on the server. Add GEMINI_API_KEY in server/.env.',
    )
  }

  const prompt = `You are an ownership verification assistant for FindIt AI, a college campus Lost & Found platform.
Compare the claimant's verification answer and message against the reported item details.
Return ONLY valid JSON:
{
  "matchLikelihood": "high | medium | low",
  "confidenceScore": 80,
  "summary": "2-sentence objective assessment for the item holder",
  "recommendedAction": "approve | ask_followup | decline"
}

ITEM DETAILS:
Title: ${item.title}
Category: ${item.category}
Color: ${item.color || 'Unspecified'}
Brand: ${item.brand || 'Unspecified'}
Description: ${item.description}
Tags: ${(item.tags || []).join(', ')}
Verification Question: ${item.verificationQuestion || 'None'}

CLAIMANT SUBMISSION:
Verification Answer: ${claim.verificationAnswer || 'None'}
Message: ${claim.message || 'None'}`

  const response = await client.models.generateContent({
    model: GEMINI_MODEL,
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    config: {
      responseMimeType: 'application/json',
      temperature: 0.1,
    },
  })

  const parsed = safeParseJson(response.text)
  if (!parsed) {
    throw new HttpError(502, 'Gemini returned an unexpected verification format.')
  }

  const score = Math.max(0, Math.min(100, Number(parsed.confidenceScore) || 0))
  const likelihood = ['high', 'medium', 'low'].includes(parsed.matchLikelihood)
    ? parsed.matchLikelihood
    : score >= 75
      ? 'high'
      : score >= 45
        ? 'medium'
        : 'low'

  const action = ['approve', 'ask_followup', 'decline'].includes(parsed.recommendedAction)
    ? parsed.recommendedAction
    : 'ask_followup'

  return {
    matchLikelihood: likelihood,
    confidenceScore: score,
    summary: String(parsed.summary || 'Review claimant details manually before handover.'),
    recommendedAction: action,
  }
}
