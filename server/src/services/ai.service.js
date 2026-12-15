import { GEMINI_MODEL, getGeminiClient, isGeminiConfigured } from '../config/gemini.js'
import { getSupabaseAdmin } from '../config/supabase.js'
import { HttpError } from '../middleware/error.middleware.js'
import { createNotification } from './notification.service.js'
import { downloadImageFromStorage } from './storage.service.js'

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
 * Image Analysis Agent: inspects an uploaded or stored item image buffer using Gemini Vision.
 */
export async function imageAnalysisAgent({ imageBase64, mimeType, storagePath, user }) {
  const client = getGeminiClient()
  if (!client || !isGeminiConfigured()) {
    throw new HttpError(
      503,
      'Gemini API is not configured on the server. Add GEMINI_API_KEY in server/.env.',
    )
  }

  let resolvedBase64 = imageBase64
  let resolvedMime = mimeType

  if (!resolvedBase64 && storagePath) {
    const downloaded = await downloadImageFromStorage(storagePath, user)
    resolvedBase64 = downloaded.buffer.toString('base64')
    resolvedMime = downloaded.mimeType
  }

  if (!resolvedBase64 || !resolvedMime) {
    return null
  }

  const response = await client.models.generateContent({
    model: GEMINI_MODEL,
    contents: [
      {
        role: 'user',
        parts: [
          {
            text: `You are the Image Analysis Agent for FindIt AI (college campus Lost & Found).
Inspect the image and return ONLY valid JSON describing visible physical traits:
{
  "objectType": "what the item is",
  "color": "primary color(s)",
  "brand": "visible brand/logo or Unknown",
  "condition": "visible condition",
  "distinctiveFeatures": ["visible visual detail 1", "detail 2"]
}`,
          },
          {
            inlineData: {
              data: resolvedBase64,
              mimeType: resolvedMime,
            },
          },
        ],
      },
    ],
    config: {
      responseMimeType: 'application/json',
      temperature: 0.15,
    },
  })

  return safeParseJson(response.text)
}

/**
 * Description Analysis Agent: synthesizes structured listing fields, tags, and a
 * verification question from user notes and optional Image Analysis Agent traits.
 */
export async function descriptionAnalysisAgent({ notes, imageTraits }) {
  const client = getGeminiClient()
  if (!client || !isGeminiConfigured()) {
    throw new HttpError(
      503,
      'Gemini API is not configured on the server. Add GEMINI_API_KEY in server/.env.',
    )
  }

  const prompt = `You are the Description Analysis Agent for FindIt AI, a college campus Lost & Found platform.
Combine the visual traits (if any) and user notes into structured JSON. Do not invent unseen facts.
Return ONLY valid JSON:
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

Visual Traits JSON: ${imageTraits ? JSON.stringify(imageTraits) : 'None'}
User Notes: ${notes?.trim() || 'None provided'}`

  const response = await client.models.generateContent({
    model: GEMINI_MODEL,
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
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
    color: String(parsed.color || imageTraits?.color || 'Unspecified').slice(0, 40),
    brand: String(parsed.brand || imageTraits?.brand || 'Unknown').slice(0, 50),
    condition: String(parsed.condition || imageTraits?.condition || 'Unspecified').slice(0, 40),
    distinctiveFeatures: Array.isArray(parsed.distinctiveFeatures)
      ? parsed.distinctiveFeatures.map(String).slice(0, 5)
      : [],
    suggestedTags: Array.isArray(parsed.suggestedTags)
      ? parsed.suggestedTags
          .map((tag) => String(tag).toLowerCase().trim())
          .filter(Boolean)
          .slice(0, 8)
      : [],
    description: String(parsed.description || '').slice(0, 500),
    verificationQuestion: String(parsed.verificationQuestion || '').slice(0, 200),
  }
}

/**
 * Orchestrates Image Analysis Agent + Description Analysis Agent for uploaded or stored images.
 */
export async function analyzeItemWithGemini({ imageBase64, mimeType, storagePath, notes, user }) {
  if (!isGeminiConfigured()) {
    throw new HttpError(
      503,
      'Gemini API is not configured on the server. Add GEMINI_API_KEY in server/.env.',
    )
  }

  if (!imageBase64 && !storagePath && (!notes || !notes.trim())) {
    throw new HttpError(400, 'Provide an item image or description notes to analyze.')
  }

  const imageTraits =
    imageBase64 || storagePath
      ? await imageAnalysisAgent({ imageBase64, mimeType, storagePath, user })
      : null

  return descriptionAnalysisAgent({ notes, imageTraits })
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
    [
      targetItem.title,
      targetItem.description,
      targetItem.color,
      targetItem.brand,
      ...(targetItem.tags || []),
    ]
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

async function persistAiMatches(targetItem, matches, source) {
  const supabase = getSupabaseAdmin()
  if (!supabase || !matches?.length || source === 'none') return

  const rows = matches.map((match) => {
    const lostItemId = targetItem.type === 'lost' ? targetItem.id : match.itemId
    const foundItemId = targetItem.type === 'found' ? targetItem.id : match.itemId
    return {
      lost_item_id: lostItemId,
      found_item_id: foundItemId,
      match_score: match.matchScore,
      confidence: match.confidence,
      reason: match.reason,
      match_source: source === 'gemini' ? 'gemini' : 'heuristic',
    }
  })

  const { error } = await supabase
    .from('ai_matches')
    .upsert(rows, { onConflict: 'lost_item_id,found_item_id' })

  if (error) {
    console.warn('Persisting ai_matches skipped:', error.message)
  }
}

/**
 * Matching Agent: ranks opposite-type open items for semantic similarity using Gemini,
 * falling back to deterministic keyword scoring if Gemini is not configured.
 */
export async function rankItemMatches(targetItem, candidateItems) {
  if (!candidateItems || candidateItems.length === 0) {
    return { matches: [], source: 'none' }
  }

  const client = getGeminiClient()
  if (!client || !isGeminiConfigured()) {
    const matches = computeHeuristicMatches(targetItem, candidateItems)
    await persistAiMatches(targetItem, matches, 'heuristic')
    return { matches, source: 'heuristic' }
  }

  const slicedCandidates = candidateItems.slice(0, 25)
  const prompt = `You are the Matching Agent for FindIt AI, a college campus Lost & Found platform.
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
      const fallbackMatches = computeHeuristicMatches(targetItem, slicedCandidates)
      await persistAiMatches(targetItem, fallbackMatches, 'heuristic')
      return { matches: fallbackMatches, source: 'heuristic' }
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
            match.confidence === 'high' ||
            match.confidence === 'medium' ||
            match.confidence === 'low'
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

    await persistAiMatches(targetItem, enriched, 'gemini')
    return { matches: enriched, source: 'gemini' }
  } catch (error) {
    console.warn('Gemini matching failed, falling back to heuristic:', error.message)
    const fallbackMatches = computeHeuristicMatches(targetItem, slicedCandidates)
    await persistAiMatches(targetItem, fallbackMatches, 'heuristic')
    return { matches: fallbackMatches, source: 'heuristic' }
  }
}

export const matchingAgent = rankItemMatches

/**
 * Ownership Verification Agent: evaluates a claimant's verification answer against item
 * traits and private question hints using Gemini. Never auto-approves claims.
 */
export async function evaluateClaimWithGemini({ item, claim }) {
  const client = getGeminiClient()
  if (!client || !isGeminiConfigured()) {
    throw new HttpError(
      503,
      'Gemini API is not configured on the server. Add GEMINI_API_KEY in server/.env.',
    )
  }

  const prompt = `You are the Ownership Verification Agent for FindIt AI, a college campus Lost & Found platform.
Compare the claimant's verification answer and message against the reported item details.
IMPORTANT: Your assessment is strictly advisory for the human item holder. Never auto-approve ownership.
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
Private Answer Hint: ${item.expectedAnswerHint || 'None'}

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

export const ownershipVerificationAgent = evaluateClaimWithGemini

/**
 * Notification Agent: dispatches persistent & Realtime alerts via Supabase.
 */
export async function notificationAgent(payload) {
  return createNotification(payload)
}

/**
 * Agent Orchestrator: runs Matching Agent -> persists ai_matches -> triggers Notification Agent
 * for high-confidence opposite-type matches without blocking report submission.
 */
export async function orchestrateNewItemAgents({ item, candidates }) {
  const { matches, source } = await matchingAgent(item, candidates)
  const topMatches = matches.filter((m) => m.matchScore >= 70).slice(0, 3)

  await Promise.all(
    topMatches.map((match) =>
      notificationAgent({
        userId: match.item.reporterId,
        title: `Potential AI Match (${match.matchScore}%)`,
        body: `A ${item.type} "${item.title}" matches your ${match.item.type} "${match.item.title}".`,
        type: 'ai_match',
        itemId: item.id,
        itemType: item.type,
      }),
    ),
  )

  return { matches, source }
}
