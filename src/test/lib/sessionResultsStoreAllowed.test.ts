// SessionResultsStore.fromNormalized: allowedHcis parameter coverage.
//
// The store filters incoming frame KPIs to a whitelist. With the new
// param, callers can switch from the default emotional set to a
// per-session priority set (typically PS dimensions in PascalCase).

import { describe, it, expect } from 'vitest'
import { SessionResultsStore } from '../../lib/results/sessionResultsStore'
import type { NormalizedResults } from '../../lib/results/resultsNormalizer'

function makeFrames(): NormalizedResults {
  return {
    a: { timestamp: 1000, stepId: '1', imageId: 'a', Joy: 50, Coherence: 80, Stress_intens: 30, Dvalence: 10, intensity: 40 } as never,
    b: { timestamp: 2000, stepId: '1', imageId: 'b', Joy: 60, Coherence: 75, Stress_intens: 35, Dvalence: 12, intensity: 42 } as never,
  }
}

describe('SessionResultsStore.fromNormalized', () => {
  it('uses the default emotional whitelist when no allowedHcis is passed', () => {
    const store = SessionResultsStore.fromNormalized(makeFrames())
    // Joy ∈ default whitelist; Coherence is not.
    expect(store.metrics).toContain('Joy')
    expect(store.metrics).not.toContain('Coherence')
  })

  it('respects an explicit allowedHcis list (intersection with frame data)', () => {
    const store = SessionResultsStore.fromNormalized(makeFrames(), ['Coherence', 'Stress_intens', 'Joy'])
    expect(store.metrics.sort()).toEqual(['Coherence', 'Joy', 'Stress_intens'])
  })

  it('returns an empty metrics array when allowedHcis intersects nothing in raw frames', () => {
    const store = SessionResultsStore.fromNormalized(makeFrames(), ['Rejection', 'Frustration'])
    expect(store.metrics).toEqual([])
    // Frames still recorded for circumplex (Dvalence/intensity always retained).
    expect(store.hasData).toBe(true)
  })

  it('always retains circumplex keys regardless of allowedHcis', () => {
    const store = SessionResultsStore.fromNormalized(makeFrames(), ['Rejection'])
    const points = store.buildCircumplexPoints()
    expect(points.length).toBeGreaterThan(0)
  })

  it('falls back to the default whitelist when allowedHcis is empty', () => {
    const store = SessionResultsStore.fromNormalized(makeFrames(), [])
    expect(store.metrics).toContain('Joy')
  })
})
