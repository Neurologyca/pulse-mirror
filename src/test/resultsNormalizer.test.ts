import { describe, it, expect } from 'vitest'
import { normalizeRawResults, extractAggMeans } from '../lib/results/resultsNormalizer'

// ── normalizeRawResults ───────────────────────────────────────────────────────

describe('normalizeRawResults', () => {
  it('returns empty object for empty input', () => {
    expect(normalizeRawResults({})).toEqual({})
  })

  it('flattens frames from a single step (modern hcis format)', () => {
    const input = {
      step1: {
        stepTypeName: 'baseline',
        img001: { hcis: { Stress: 42, Attention: 80 }, timestamp: 1000 },
        img002: { hcis: { Stress: 50, Attention: 70 }, timestamp: 2000 },
      }
    }
    const result = normalizeRawResults(input)

    expect(Object.keys(result)).toHaveLength(2)
    expect(result['img001']).toMatchObject({ Stress: 42, Attention: 80, timestamp: 1000, stepId: 'step1', stepTypeName: 'baseline' })
    expect(result['img002']).toMatchObject({ Stress: 50, Attention: 70, timestamp: 2000 })
  })

  it('falls back to legacy flat format (metrics at frame root)', () => {
    const input = {
      step1: {
        img001: { Stress: 30, Attention: 60, timestamp: 500 },
      }
    }
    const result = normalizeRawResults(input)
    expect(result['img001']).toMatchObject({ Stress: 30, Attention: 60, timestamp: 500 })
    // timestamp should not appear in metrics but should be preserved
    expect(result['img001'].timestamp).toBe(500)
  })

  it('skips frames with no numeric timestamp', () => {
    const input = {
      step1: {
        img001: { hcis: { Stress: 10 }, timestamp: 'bad' },
        img002: { hcis: { Stress: 20 }, timestamp: 1000 },
      }
    }
    const result = normalizeRawResults(input)
    expect(Object.keys(result)).toHaveLength(1)
    expect(result['img002']).toBeDefined()
  })

  it('skips non-object values inside a step', () => {
    const input = {
      step1: {
        stepTypeName: 'baseline', // string — should be skipped as a frame
        img001: { hcis: { Stress: 10 }, timestamp: 100 },
      }
    }
    const result = normalizeRawResults(input)
    expect(Object.keys(result)).toHaveLength(1)
  })

  it('handles multiple steps with overlapping imageIds (last one wins)', () => {
    const input = {
      step1: { img001: { hcis: { Stress: 10 }, timestamp: 100 } },
      step2: { img001: { hcis: { Stress: 99 }, timestamp: 200 } },
    }
    const result = normalizeRawResults(input)
    // Last write wins for same imageId
    expect(result['img001'].timestamp).toBe(200)
  })

  it('attaches stepId to each frame', () => {
    const input = {
      myStepId: { img1: { hcis: { Joy: 5 }, timestamp: 100 } }
    }
    const result = normalizeRawResults(input)
    expect(result['img1'].stepId).toBe('myStepId')
    expect(result['img1'].imageId).toBe('img1')
  })

  it('does not include stepTypeName key in metrics', () => {
    const input = {
      step1: {
        stepTypeName: 'answerUser',
        img1: { hcis: { Stress: 5 }, timestamp: 100 },
      }
    }
    const result = normalizeRawResults(input)
    // 'stepTypeName' is metadata, not a frame key
    expect(result['stepTypeName']).toBeUndefined()
  })
})

// ── extractAggMean ────────────────────────────────────────────────────────────
describe('extractAggMeans', () => {
    it('returns empty for empty input', () => {
      expect(extractAggMeans({})).toEqual({})
    })

    it('extracts mean values keyed by step', () => {
      const input = {
        someKey: { mean: { Stress: 45.5, Attention: 72, Joy: 0 } },
      }
      const result = extractAggMeans(input)
      expect(result['someKey']).toMatchObject({ Stress: 45.5, Attention: 72, Joy: 0 })
    })

    it('parses string numbers in mean', () => {
      const input = {
        k: { mean: { Stress: '38.2', Attention: '60' } },
      }
      const result = extractAggMeans(input)
      expect(result['k'].Stress).toBeCloseTo(38.2)
      expect(result['k'].Attention).toBe(60)
    })

    it('ignores non-numeric values in mean', () => {
      const input = {
        k: { mean: { Stress: 'bad', Attention: null, Joy: 10 } },
      }
      const result = extractAggMeans(input)
      expect(result['k'].Stress).toBeUndefined()
      expect(result['k'].Attention).toBeUndefined()
      expect(result['k'].Joy).toBe(10)
    })

    it('returns all blocks when multiple keys exist', () => {
      const input = {
        block1: { mean: { Stress: 10 } },
        block2: { mean: { Stress: 99 } },
      }
      const result = extractAggMeans(input)
      expect(result['block1'].Stress).toBe(10)
      expect(result['block2'].Stress).toBe(99)
    })
  })
