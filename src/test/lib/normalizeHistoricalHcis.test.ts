// resultsNormalizer.normalizeHistoricalHcis — frame-by-frame extractor
// over `agg_results[step].hictorical_hcis` (Engine typo intentional).

import { describe, it, expect } from 'vitest'
import { normalizeHistoricalHcis } from '../../lib/results/resultsNormalizer'

const AGG_RESULTS_FIXTURE = {
  '2': {
    mean: { Coherence: 86, Stress_intens: 62 },
    stepType: 'Video',
    hictorical_hcis: {
      '314461': {
        timestamp: 1778488970833,
        hcis: { Coherence: 80, Cognitive_effort: 63.5, Stress_intens: 77.9, Dvalence: 12, intensity: 42 },
      },
      '314462': {
        timestamp: 1778488970948,
        hcis: { Coherence: 80, Cognitive_effort: 51.4, Stress_intens: 60.6, Dvalence: 10, intensity: 40 },
      },
    },
  },
  '3': {
    mean: { Coherence: 79 },
    stepType: 'Answer',
    hictorical_hcis: {
      '314485': {
        timestamp: 1778488980000,
        hcis: { Coherence: 75, Frustration: 14, Rejection: 22 },
      },
    },
  },
}

describe('normalizeHistoricalHcis', () => {
  it('returns an empty map when aggResults is empty', () => {
    expect(normalizeHistoricalHcis({})).toEqual({})
  })

  it('flattens every frame keyed by imageId across steps', () => {
    const out = normalizeHistoricalHcis(AGG_RESULTS_FIXTURE)
    expect(Object.keys(out).sort()).toEqual(['314461', '314462', '314485'])
  })

  it('preserves the 5 priority HCIs per frame (the key win of this path)', () => {
    const out = normalizeHistoricalHcis(AGG_RESULTS_FIXTURE)
    expect(out['314461'].Coherence).toBe(80)
    expect(out['314461'].Cognitive_effort).toBe(63.5)
    expect(out['314461'].Stress_intens).toBe(77.9)
    expect(out['314485'].Frustration).toBe(14)
    expect(out['314485'].Rejection).toBe(22)
  })

  it('attaches timestamp, stepId, imageId and stepTypeName to each frame', () => {
    const out = normalizeHistoricalHcis(AGG_RESULTS_FIXTURE)
    expect(out['314461'].timestamp).toBe(1778488970833)
    expect(out['314461'].stepId).toBe('2')
    expect(out['314461'].imageId).toBe('314461')
    expect(out['314461'].stepTypeName).toBe('Video')
    expect(out['314485'].stepTypeName).toBe('Answer')
  })

  it('skips frames with non-numeric timestamps', () => {
    const fixture = {
      '1': {
        stepType: 'Video',
        hictorical_hcis: {
          'bad':  { timestamp: 'NaN', hcis: { Coherence: 50 } },
          'good': { timestamp: 1000, hcis: { Coherence: 50 } },
        },
      },
    }
    const out = normalizeHistoricalHcis(fixture)
    expect(Object.keys(out)).toEqual(['good'])
  })

  it('skips steps without hictorical_hcis (e.g. baseline)', () => {
    const fixture = {
      '1': { stepType: 'Baseline', mean: { Coherence: 50 } },
      '2': {
        stepType: 'Video',
        hictorical_hcis: { 'a': { timestamp: 1, hcis: { Coherence: 80 } } },
      },
    }
    const out = normalizeHistoricalHcis(fixture)
    expect(Object.keys(out)).toEqual(['a'])
  })
})
