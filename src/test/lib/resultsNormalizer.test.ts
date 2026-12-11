// resultsNormalizer tests.
//
// Pure functions — no mocks needed.

import { describe, it, expect } from 'vitest'
import { normalizeRawResults, extractAggMeans } from '../../lib/results/resultsNormalizer'

// ─── normalizeRawResults ──────────────────────────────────────────────────────

describe('normalizeRawResults', () => {
  it('returns empty map for empty input', () => {
    expect(normalizeRawResults({})).toEqual({})
  })

  it('skips step entries that are not objects', () => {
    const result = normalizeRawResults({ step1: 'garbage' as unknown as Record<string, unknown> })
    expect(result).toEqual({})
  })

  it('skips frames with missing timestamp', () => {
    const input = {
      s1: { img1: { Stress: 10 } },
    }
    expect(normalizeRawResults(input)).toEqual({})
  })

  it('skips frames where timestamp is NaN string', () => {
    const input = {
      s1: { img1: { timestamp: 'not-a-number' } },
    }
    expect(normalizeRawResults(input)).toEqual({})
  })

  it('flattens frames by imageId', () => {
    const input = {
      s1: {
        stepTypeName: 'baseline',
        img1: { timestamp: 1000, Stress: 10 },
        img2: { timestamp: 2000, Joy: 20 },
      },
    }
    const result = normalizeRawResults(input)
    expect(Object.keys(result)).toEqual(expect.arrayContaining(['img1', 'img2']))
  })

  it('injects stepId and imageId into each frame', () => {
    const input = { s1: { img1: { timestamp: 500 } } }
    const result = normalizeRawResults(input)
    expect(result['img1'].stepId).toBe('s1')
    expect(result['img1'].imageId).toBe('img1')
  })

  it('injects stepTypeName when present', () => {
    const input = { s1: { stepTypeName: 'video', img1: { timestamp: 100 } } }
    expect(normalizeRawResults(input)['img1'].stepTypeName).toBe('video')
  })

  it('omits stepTypeName when absent', () => {
    const input = { s1: { img1: { timestamp: 100 } } }
    expect('stepTypeName' in normalizeRawResults(input)['img1']).toBe(false)
  })

  it('extracts metrics from hcis sub-object (new format)', () => {
    const input = {
      s1: { img1: { timestamp: 100, hcis: { Stress: 42, Joy: 7 } } },
    }
    const frame = normalizeRawResults(input)['img1']
    expect(frame['Stress']).toBe(42)
    expect(frame['Joy']).toBe(7)
  })

  it('falls back to direct frame fields when hcis absent (legacy format)', () => {
    const input = {
      s1: { img1: { timestamp: 100, Stress: 99 } },
    }
    const frame = normalizeRawResults(input)['img1']
    expect(frame['Stress']).toBe(99)
  })

  it('floors fractional timestamps', () => {
    const input = { s1: { img1: { timestamp: 100.9 } } }
    expect(normalizeRawResults(input)['img1'].timestamp).toBe(100)
  })

  it('accepts string timestamps that parse as valid numbers', () => {
    const input = { s1: { img1: { timestamp: '250' } } }
    expect(normalizeRawResults(input)['img1'].timestamp).toBe(250)
  })
})

// ─── extractAggMeans ─────────────────────────────────────────────────────────

describe('extractAggMeans', () => {
  it('returns empty map for empty input', () => {
    expect(extractAggMeans({})).toEqual({})
  })

  it('extracts numeric means by step key', () => {
    const input = {
      step1: { mean: { Stress: 25, Joy: 40 } },
    }
    const result = extractAggMeans(input)
    expect(result['step1']).toEqual({ Stress: 25, Joy: 40 })
  })

  it('parses string-encoded numbers', () => {
    const input = {
      step1: { mean: { Stress: '33.5' } },
    }
    expect(extractAggMeans(input)['step1']['Stress']).toBe(33.5)
  })

  it('skips entries with no mean field', () => {
    const input = { step1: { noMean: true } }
    expect(extractAggMeans(input)).toEqual({})
  })

  it('skips entries where mean is not an object', () => {
    const input = { step1: { mean: 'oops' } }
    expect(extractAggMeans(input)).toEqual({})
  })

  it('omits individual keys whose values are not numeric', () => {
    const input = {
      step1: { mean: { Stress: 10, bad: null } },
    }
    const result = extractAggMeans(input)
    expect(result['step1']).toEqual({ Stress: 10 })
  })
})
