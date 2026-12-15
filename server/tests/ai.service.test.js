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
})
