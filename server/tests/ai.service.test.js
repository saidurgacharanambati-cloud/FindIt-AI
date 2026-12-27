import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  analyzeItemWithGemini,
  descriptionAnalysisAgent,
  evaluateClaimWithGemini,
  imageAnalysisAgent,
  matchingAgent,
  notificationAgent,
  ownershipVerificationAgent,
  rankItemMatches,
  runGeminiGenerate,
} from '../src/services/ai.service.js'

describe('AI Service & Multi-Agent Pipeline', () => {
  it('exports all preserved AI agents', () => {
    assert.equal(typeof imageAnalysisAgent, 'function')
    assert.equal(typeof descriptionAnalysisAgent, 'function')
    assert.equal(typeof matchingAgent, 'function')
    assert.equal(typeof ownershipVerificationAgent, 'function')
    assert.equal(typeof notificationAgent, 'function')
  })

  it('returns empty matches when candidate list is empty', async () => {
    const result = await rankItemMatches({ id: '1', type: 'lost', title: 'Keys' }, [])
    assert.equal(result.source, 'none')
    assert.deepEqual(result.matches, [])
  })

  it('ranks matching campus items higher using heuristic fallback when Gemini key is unset', async () => {
    const targetItem = {
      id: 'lost-1',
      type: 'lost',
      title: 'Blue Hydro Flask Water Bottle',
      category: 'Accessories',
      color: 'Blue',
      brand: 'Hydro Flask',
      building: 'Central Library',
      description: 'Left my insulated blue bottle near the quiet study pods.',
      tags: ['bottle', 'hydro', 'blue'],
    }

    const candidates = [
      {
        id: 'found-unrelated',
        type: 'found',
        title: 'Calculus Textbook',
        category: 'Books & Notes',
        color: 'White',
        brand: 'Pearson',
        building: 'Sports Complex',
        description: 'Found on bench outside gym.',
        tags: ['book', 'math'],
      },
      {
        id: 'found-match',
        type: 'found',
        title: 'Insulated Blue Bottle',
        category: 'Accessories',
        color: 'Blue',
        brand: 'Hydro Flask',
        building: 'Central Library',
        description: 'Found blue Hydro Flask bottle on 2nd floor table.',
        tags: ['bottle', 'blue'],
      },
    ]

    const result = await rankItemMatches(targetItem, candidates)
    assert.equal(result.source, 'heuristic')
    assert.equal(result.matches.length, 1)
    assert.equal(result.matches[0].itemId, 'found-match')
    assert.ok(result.matches[0].matchScore >= 75)
    assert.equal(result.matches[0].confidence, 'high')
  })

  it('throws 503 when analyzeItemWithGemini is called without GEMINI_API_KEY', async () => {
    await assert.rejects(
      () => analyzeItemWithGemini({ notes: 'Black backpack' }),
      (err) => err.statusCode === 503 && /GEMINI_API_KEY/i.test(err.message),
    )
  })

  it('throws 503 when evaluateClaimWithGemini is called without GEMINI_API_KEY', async () => {
    await assert.rejects(
      () =>
        evaluateClaimWithGemini({
          item: { title: 'Wallet', category: 'Bags & Wallets', description: 'Brown leather' },
          claim: { verificationAnswer: 'Student ID inside', message: 'Lost near union' },
        }),
      (err) => err.statusCode === 503 && /GEMINI_API_KEY/i.test(err.message),
    )
  })

  it('runGeminiGenerate maps upstream 429 quota errors to HttpError 429 without retrying', async () => {
    let calls = 0
    const mockClient = {
      models: {
        generateContent: async () => {
          calls += 1
          const err = new Error('{"error":{"code":429,"status":"RESOURCE_EXHAUSTED"}}')
          err.status = 429
          throw err
        },
      },
    }

    await assert.rejects(
      () => runGeminiGenerate(mockClient, {}, { maxRetries: 2, baseDelayMs: 0 }),
      (err) => err.statusCode === 429 && /quota|rate limit/i.test(err.message),
    )
    assert.equal(calls, 1)
  })

  it('runGeminiGenerate retries transient 503 errors with bounded backoff and succeeds if recovered', async () => {
    let calls = 0
    const mockClient = {
      models: {
        generateContent: async () => {
          calls += 1
          if (calls < 3) {
            const err = new Error('{"error":{"code":503,"status":"UNAVAILABLE"}}')
            err.status = 503
            throw err
          }
          return { text: '{"ok":true}' }
        },
      },
    }

    const res = await runGeminiGenerate(mockClient, {}, { maxRetries: 2, baseDelayMs: 1 })
    assert.equal(res.text, '{"ok":true}')
    assert.equal(calls, 3)
  })

  it('runGeminiGenerate maps upstream 503 unavailable errors to HttpError 503 after max retries without leaking raw payload', async () => {
    let calls = 0
    const mockClient = {
      models: {
        generateContent: async () => {
          calls += 1
          const err = new Error('{"error":{"code":503,"status":"UNAVAILABLE","secret":"should-not-leak"}}')
          err.status = 503
          throw err
        },
      },
    }

    await assert.rejects(
      () => runGeminiGenerate(mockClient, {}, { maxRetries: 2, baseDelayMs: 0 }),
      (err) =>
        err.statusCode === 503 &&
        /temporarily unavailable/i.test(err.message) &&
        !err.message.includes('should-not-leak'),
    )
    assert.equal(calls, 3)
  })

  it('runGeminiGenerate maps unexpected upstream errors to HttpError 502', async () => {
    const mockClient = {
      models: {
        generateContent: async () => {
          throw new Error('Malformed upstream socket reset')
        },
      },
    }

    await assert.rejects(
      () => runGeminiGenerate(mockClient, {}, { maxRetries: 2, baseDelayMs: 0 }),
      (err) => err.statusCode === 502 && /failed unexpectedly/i.test(err.message),
    )
  })
})
