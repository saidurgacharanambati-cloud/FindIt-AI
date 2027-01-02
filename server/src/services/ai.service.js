import { GEMINI_MODEL, getGeminiClient, isGeminiConfigured } from '../config/gemini.js'
import { getSupabaseAdmin } from '../config/supabase.js'
import { HttpError } from '../middleware/error.middleware.js'
import {
  approximateCoordinate,
  formatDistance,
  haversineDistanceMeters,
} from '../utils/geo.js'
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

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/**
 * Calls @google/genai generateContent with bounded exponential backoff on transient 503/504
 * capacity spikes and normalizes upstream errors into safe HttpError instances without
 * leaking raw upstream error payloads or credentials.
 */
export async function runGeminiGenerate(
  client,
  params,
  { maxRetries = 2, baseDelayMs = 800 } = {},
) {
  const maxAttempts = Math.max(1, maxRetries + 1)

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    try {
      return await client.models.generateContent(params)
    } catch (err) {
      const status = Number(err?.statusCode ?? err?.status)
      const msg = String(err?.message || '')
      const isTransientUnavailable =
        status === 503 ||
        status === 504 ||
        /unavailable|high demand|overloaded|timed? out/i.test(msg)

      console.warn('[Gemini Upstream Error]', {
        model: params?.model || GEMINI_MODEL,
        status: Number.isFinite(status) ? status : 'unknown',
        attempt: attempt + 1,
        maxAttempts,
      })

      if (isTransientUnavailable && attempt < maxAttempts - 1) {
        if (baseDelayMs > 0) {
          const jitter = Math.floor(Math.random() * 150)
          await delay(baseDelayMs * 2 ** attempt + jitter)
        }
        continue
      }

      if (status === 429 || /quota|rate limit|resource_exhausted/i.test(msg)) {
        throw new HttpError(429, 'Gemini API quota or rate limit exceeded. Please try again later.')
      }
      if (isTransientUnavailable) {
        throw new HttpError(
          503,
          'Gemini AI service is temporarily unavailable due to high demand. Please try again shortly.',
        )
      }
      if (status === 401 || status === 403 || /api key|permission_denied|unauthenticated/i.test(msg)) {
        throw new HttpError(502, 'Gemini API authentication failed. Verify server configuration.')
      }
      if (status === 400 || /invalid_argument/i.test(msg)) {
        throw new HttpError(400, 'Invalid image or text payload for Gemini AI analysis.')
      }
      throw new HttpError(502, 'Gemini AI request failed unexpectedly.')
    }
  }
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

  const response = await runGeminiGenerate(client, {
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

  const response = await runGeminiGenerate(client, {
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

function summarizeItemForMatching(item, targetItem = null) {
  const distanceMeters = targetItem
    ? haversineDistanceMeters(
        targetItem.latitude,
        targetItem.longitude,
        item.latitude,
        item.longitude,
      )
    : null
  const proximitySignal =
    distanceMeters === null
      ? 'unknown'
      : distanceMeters <= 150
        ? 'very_close'
        : distanceMeters <= 500
          ? 'nearby'
          : distanceMeters <= 2000
            ? 'campus_range'
            : 'distant'

  return {
    id: item.id,
    type: item.type,
    title: item.title,
    category: item.category,
    color: item.color || '',
    brand: item.brand || '',
    description: item.description || '',
    tags: item.tags || [],
    building: item.building || '',
    ...(distanceMeters !== null ? { distanceMeters, proximitySignal } : {}),
    createdAt: item.createdAt || '',
  }
}

export function canUserAccessAiMatch(
  { lostReporterId, foundReporterId } = {},
  user,
) {
  if (!user?.id) return false
  if (user.role === 'admin') return true
  return user.id === lostReporterId || user.id === foundReporterId
}

export function sanitizeMatchCandidate(candidate, viewer = null, isApprovedClaim = false) {
  if (!candidate || typeof candidate !== 'object') return candidate
  const {
    reporterEmail: _reporterEmail,
    storagePath: _storagePath,
    expectedAnswerHint: _expectedAnswerHint,
    recoveryLatitude,
    recoveryLongitude,
    recoveryLocationDescription,
    locationAccuracy: _locationAccuracy,
    locationCapturedAt: _locationCapturedAt,
    locationSource: _locationSource,
    ...safeFields
  } = candidate

  const canSeeExact = Boolean(
    viewer?.id &&
      (viewer.role === 'admin' ||
        viewer.id === candidate.reporterId ||
        isApprovedClaim),
  )

  return {
    ...safeFields,
    coordinates: canSeeExact ? candidate.coordinates || null : null,
    latitude: canSeeExact
      ? candidate.latitude ?? null
      : approximateCoordinate(candidate.latitude),
    longitude: canSeeExact
      ? candidate.longitude ?? null
      : approximateCoordinate(candidate.longitude),
    exactLocationAuthorized: canSeeExact,
    isApproximateLocation: Boolean(
      !canSeeExact && candidate.latitude != null && candidate.longitude != null,
    ),
    ...(canSeeExact && recoveryLatitude !== undefined
      ? {
          recoveryLatitude: recoveryLatitude ?? null,
          recoveryLongitude: recoveryLongitude ?? null,
          recoveryLocationDescription: recoveryLocationDescription || '',
        }
      : {
          recoveryLatitude: null,
          recoveryLongitude: null,
          recoveryLocationDescription: '',
        }),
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
        score += 15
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

      const distanceMeters = haversineDistanceMeters(
        targetItem.latitude,
        targetItem.longitude,
        candidate.latitude,
        candidate.longitude,
      )
      // Proximity assists ranking only when at least one attribute/category signal exists
      if (distanceMeters !== null && score > 0) {
        if (distanceMeters <= 150) score += 20
        else if (distanceMeters <= 500) score += 14
        else if (distanceMeters <= 1500) score += 8
        else if (distanceMeters <= 3000) score += 4
        reasons.push(`${formatDistance(distanceMeters)} apart`)
      }

      const cappedScore = Math.min(95, score)
      return {
        itemId: candidate.id,
        matchScore: cappedScore,
        confidence: cappedScore >= 75 ? 'high' : cappedScore >= 50 ? 'medium' : 'low',
        reason: reasons.join('; ') || 'Partial attribute overlap',
        ...(distanceMeters !== null ? { distanceMeters } : {}),
        item: sanitizeMatchCandidate(candidate),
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
Use geographical proximity (distanceMeters / proximitySignal) as an additional signal alongside category, description, color, brand, and timestamps—remember items can be moved, so proximity must never be the sole criterion. Never output raw latitude/longitude coordinates in the reason text.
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
${JSON.stringify(
  slicedCandidates.map((c) => summarizeItemForMatching(c, targetItem)),
  null,
  2,
)}`

  try {
    const response = await runGeminiGenerate(client, {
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
        const distanceMeters = haversineDistanceMeters(
          targetItem.latitude,
          targetItem.longitude,
          candidate.latitude,
          candidate.longitude,
        )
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
          ...(distanceMeters !== null ? { distanceMeters } : {}),
          item: sanitizeMatchCandidate(candidate),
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

  const response = await runGeminiGenerate(client, {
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

/**
 * Lists persisted AI matches involving items reported by the signed-in user.
 * Returns only sanitized public item summaries (never private verification hints or emails).
 */
export async function listAiMatchesForUser(user) {
  if (!user?.id) {
    throw new HttpError(401, 'Authentication required.')
  }
  const supabase = getSupabaseAdmin()
  if (!supabase) {
    throw new HttpError(503, 'Supabase PostgreSQL is not configured on the server.')
  }

  const [{ data: myLost }, { data: myFound }] = await Promise.all([
    supabase.from('lost_items').select('id').eq('reporter_id', user.id),
    supabase.from('found_items').select('id').eq('reporter_id', user.id),
  ])

  const myLostIds = (myLost || []).map((r) => r.id)
  const myFoundIds = (myFound || []).map((r) => r.id)
  if (myLostIds.length === 0 && myFoundIds.length === 0) {
    return []
  }

  const matchQueries = []
  if (myLostIds.length > 0) {
    matchQueries.push(
      supabase
        .from('ai_matches')
        .select('*')
        .in('lost_item_id', myLostIds)
        .order('match_score', { ascending: false })
        .limit(40),
    )
  }
  if (myFoundIds.length > 0) {
    matchQueries.push(
      supabase
        .from('ai_matches')
        .select('*')
        .in('found_item_id', myFoundIds)
        .order('match_score', { ascending: false })
        .limit(40),
    )
  }

  const responses = await Promise.all(matchQueries)
  const uniqueRows = new Map()
  for (const res of responses) {
    if (res.error) throw new HttpError(500, `Failed to load AI matches: ${res.error.message}`)
    for (const row of res.data || []) {
      uniqueRows.set(row.id, row)
    }
  }

  const rows = [...uniqueRows.values()]
  if (rows.length === 0) return []

  const lostIds = [...new Set(rows.map((r) => r.lost_item_id))]
  const foundIds = [...new Set(rows.map((r) => r.found_item_id))]

  const { createSignedImageUrl } = await import('./storage.service.js')
  const [
    { data: lostItems },
    { data: foundItems },
    { data: lostImages },
    { data: foundImages },
    { data: approvedClaims },
  ] = await Promise.all([
    supabase
      .from('lost_items')
      .select('*')
      .in('id', lostIds),
    supabase
      .from('found_items')
      .select('*')
      .in('id', foundIds),
    supabase
      .from('item_images')
      .select('lost_item_id, storage_path, is_primary')
      .eq('item_type', 'lost')
      .in('lost_item_id', lostIds),
    supabase
      .from('item_images')
      .select('found_item_id, storage_path, is_primary')
      .eq('item_type', 'found')
      .in('found_item_id', foundIds),
    supabase
      .from('ownership_claims')
      .select('lost_item_id, found_item_id')
      .eq('claimant_id', user.id)
      .eq('status', 'approved'),
  ])

  const approvedItemIds = new Set(
    (approvedClaims || []).flatMap((c) => [c.lost_item_id, c.found_item_id]).filter(Boolean),
  )

  const buildImageMap = async (imgs, keyCol) => {
    const chosen = new Map()
    for (const img of imgs || []) {
      const k = img[keyCol]
      if (!chosen.has(k) || img.is_primary) chosen.set(k, img.storage_path)
    }
    const urls = new Map()
    await Promise.all(
      [...chosen.entries()].map(async ([k, sp]) => {
        urls.set(k, await createSignedImageUrl(sp))
      }),
    )
    return urls
  }

  const [lostUrlMap, foundUrlMap] = await Promise.all([
    buildImageMap(lostImages, 'lost_item_id'),
    buildImageMap(foundImages, 'found_item_id'),
  ])

  const mapRaw = (row, type, imgMap) =>
    row
      ? {
          id: row.id,
          type,
          reporterId: row.reporter_id,
          title: row.title,
          description: row.description,
          category: row.category,
          color: row.color || '',
          brand: row.brand || '',
          tags: row.tags || [],
          building: row.building || '',
          locationName: row.location_name || '',
          locationDescription: row.location_description || '',
          latitude:
            row.latitude !== undefined && row.latitude !== null ? Number(row.latitude) : null,
          longitude:
            row.longitude !== undefined && row.longitude !== null
              ? Number(row.longitude)
              : null,
          ...(type === 'found'
            ? {
                recoveryLocationStatus:
                  row.recovery_location_status || 'at_found_location',
                recoveryLatitude:
                  row.recovery_latitude !== undefined && row.recovery_latitude !== null
                    ? Number(row.recovery_latitude)
                    : null,
                recoveryLongitude:
                  row.recovery_longitude !== undefined && row.recovery_longitude !== null
                    ? Number(row.recovery_longitude)
                    : null,
                recoveryLocationDescription: row.recovery_location_description || '',
              }
            : {}),
          eventDate: row.event_date,
          status: row.status,
          imageUrl: imgMap.get(row.id) || '',
          createdAt: row.created_at,
        }
      : null

  const lostRawMap = new Map((lostItems || []).map((r) => [r.id, mapRaw(r, 'lost', lostUrlMap)]))
  const foundRawMap = new Map(
    (foundItems || []).map((r) => [r.id, mapRaw(r, 'found', foundUrlMap)]),
  )

  return rows
    .filter((row) => {
      const lost = lostRawMap.get(row.lost_item_id)
      const found = foundRawMap.get(row.found_item_id)
      if (!lost || !found) return false
      return canUserAccessAiMatch(
        { lostReporterId: lost.reporterId, foundReporterId: found.reporterId },
        user,
      )
    })
    .map((row) => {
      const rawLost = lostRawMap.get(row.lost_item_id)
      const rawFound = foundRawMap.get(row.found_item_id)
      const distanceMeters = haversineDistanceMeters(
        rawLost.latitude,
        rawLost.longitude,
        rawFound.latitude,
        rawFound.longitude,
      )

      return {
        id: row.id,
        matchScore: row.match_score,
        confidence: row.confidence,
        reason: row.reason,
        matchSource: row.match_source,
        distanceMeters,
        createdAt: row.created_at,
        lostItem: sanitizeMatchCandidate(rawLost, user, approvedItemIds.has(rawLost.id)),
        foundItem: sanitizeMatchCandidate(rawFound, user, approvedItemIds.has(rawFound.id)),
      }
    })
    .sort((a, b) => b.matchScore - a.matchScore)
}
