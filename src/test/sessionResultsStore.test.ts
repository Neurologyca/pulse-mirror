import { describe, it, expect } from 'vitest'
import { SessionResultsStore } from '../lib/results/sessionResultsStore'
import type { NormalizedResults } from '../lib/results/resultsNormalizer'

// ── Helpers ───────────────────────────────────────────────────────────────────

function makeFrame(t: number, hcis: Record<string, number>): NormalizedResults[string] {
  return { timestamp: t, stepId: 's1', imageId: `img${t}`, ...hcis }
}

const SAMPLE_FRAMES: NormalizedResults = {
  img1: makeFrame(1000, { Attention: 80, Joy: 20, Dvalence: 40, intensity: 60 }),
  img2: makeFrame(2000, { Attention: 60, Joy: 40, Dvalence: -20, intensity: 50 }),
  img3: makeFrame(3000, { Attention: 70, Joy: 10, Dvalence: 80, intensity: 70 }),
}

// ── fromNormalized ────────────────────────────────────────────────────────────

describe('SessionResultsStore.fromNormalized', () => {
  it('returns empty store for empty input', () => {
    const store = SessionResultsStore.fromNormalized({})
    expect(store.hasData).toBe(false)
    expect(store.metrics).toHaveLength(0)
  })

  it('builds store from valid frames', () => {
    const store = SessionResultsStore.fromNormalized(SAMPLE_FRAMES)
    expect(store.hasData).toBe(true)
    expect(store.metrics).toContain('Attention')
    expect(store.metrics).toContain('Joy')
  })

  // A 0 is a real value (e.g. no frame with attention), not a gap: since
  // a302d12 ("hci value 0.0 bug") metrics that are 0 all session are kept.
  // Only a key that never arrives is left out.
  it('keeps metrics that are zero all session (a zero is a value, not a gap)', () => {
    const frames: NormalizedResults = {
      img1: makeFrame(1000, { Attention: 0, Joy: 0, Sadness: 5 }),
    }
    const store = SessionResultsStore.fromNormalized(frames)
    expect(store.metrics).toContain('Attention')
    expect(store.metrics).toContain('Joy')
    expect(store.metrics).toContain('Sadness')
    expect(store.metrics).not.toContain('Fear')
  })

  it('excludes non-whitelisted HCI keys from metrics list', () => {
    const frames: NormalizedResults = {
      img1: makeFrame(1000, { UnknownMetric: 99, Attention: 50 }),
    }
    const store = SessionResultsStore.fromNormalized(frames)
    expect(store.metrics).not.toContain('UnknownMetric')
  })

  it('sorts frames by timestamp ascending', () => {
    const frames: NormalizedResults = {
      img3: makeFrame(3000, { Attention: 70 }),
      img1: makeFrame(1000, { Attention: 80 }),
      img2: makeFrame(2000, { Attention: 60 }),
    }
    const store = SessionResultsStore.fromNormalized(frames)
    const series = store.buildTimeSeries({ smoothing: 1 })
    expect(series[0].t).toBe(1000)
    expect(series[1].t).toBe(2000)
    expect(series[2].t).toBe(3000)
  })

  it('skips frames with no numeric timestamp', () => {
    const frames: NormalizedResults = {
      img1: { timestamp: 'bad' as unknown as number, stepId: 's1', imageId: 'img1', Attention: 50 },
      img2: makeFrame(1000, { Attention: 50 }),
    }
    const store = SessionResultsStore.fromNormalized(frames)
    expect(store.hasData).toBe(true) // only img2
  })

  it('parses string numbers as metric values', () => {
    const frames: NormalizedResults = {
      img1: { timestamp: 1000, stepId: 's1', imageId: 'img1', Attention: '75' as unknown as number },
    }
    const store = SessionResultsStore.fromNormalized(frames)
    expect(store.metrics).toContain('Attention')
  })
})

// ── buildTimeSeries ───────────────────────────────────────────────────────────

describe('SessionResultsStore.buildTimeSeries', () => {
  it('returns empty array for empty store', () => {
    const store = SessionResultsStore.fromNormalized({})
    expect(store.buildTimeSeries()).toHaveLength(0)
  })

  it('returns raw values with smoothing=1', () => {
    const store = SessionResultsStore.fromNormalized(SAMPLE_FRAMES)
    const series = store.buildTimeSeries({ smoothing: 1 })
    expect(series[0].values.Attention).toBeCloseTo(80)
  })

  it('applies exponential smoothing < 1', () => {
    const frames: NormalizedResults = {
      img1: makeFrame(1000, { Attention: 0 }),
      img2: makeFrame(2000, { Attention: 100 }),
    }
    const store = SessionResultsStore.fromNormalized(frames)
    const smoothed = store.buildTimeSeries({ smoothing: 0.5 })
    // With smoothing=0.5, second value should be 0 + (100-0)*0.5 = 50
    expect(smoothed[1].values.Attention).toBeCloseTo(50)
  })

  it('clamps values to -100..100', () => {
    const frames: NormalizedResults = {
      img1: makeFrame(1000, { Attention: 200 }),
    }
    const store = SessionResultsStore.fromNormalized(frames)
    const series = store.buildTimeSeries({ smoothing: 1 })
    expect(series[0].values.Attention).toBe(100)
  })

  it('filters by time range', () => {
    const store = SessionResultsStore.fromNormalized(SAMPLE_FRAMES)
    const series = store.buildTimeSeries({ startMs: 1500, endMs: 2500 })
    expect(series).toHaveLength(1)
    expect(series[0].t).toBe(2000)
  })
})

// ── buildCircumplexPoints ─────────────────────────────────────────────────────

describe('SessionResultsStore.buildCircumplexPoints', () => {
  it('returns empty for store with no data', () => {
    const store = SessionResultsStore.fromNormalized({})
    expect(store.buildCircumplexPoints()).toHaveLength(0)
  })

  it('maps Dvalence correctly: -100 → x=0, 0 → x=50, 100 → x=100', () => {
    const frames: NormalizedResults = {
      a: makeFrame(1000, { Dvalence: -100, intensity: 50 }),
      b: makeFrame(2000, { Dvalence: 0,    intensity: 50 }),
      c: makeFrame(3000, { Dvalence: 100,  intensity: 50 }),
    }
    const store = SessionResultsStore.fromNormalized(frames)
    const pts = store.buildCircumplexPoints()
    const sorted = pts.sort((a, b) => a.x - b.x)
    expect(sorted[0].x).toBeCloseTo(0)
    expect(sorted[1].x).toBeCloseTo(50)
    expect(sorted[2].x).toBeCloseTo(100)
  })

  it('clamps Dvalence outside -100..100', () => {
    const frames: NormalizedResults = {
      a: makeFrame(1000, { Dvalence: 150, intensity: 50 }),
    }
    const store = SessionResultsStore.fromNormalized(frames)
    const pts = store.buildCircumplexPoints()
    expect(pts[0].x).toBe(100) // (100+100)/2
  })

  it('skips frames missing Dvalence or intensity', () => {
    const frames: NormalizedResults = {
      a: makeFrame(1000, { Dvalence: 50 }), // no intensity
      b: makeFrame(2000, { intensity: 50 }), // no Dvalence
      c: makeFrame(3000, { Dvalence: 50, intensity: 50 }), // valid
    }
    const store = SessionResultsStore.fromNormalized(frames)
    const pts = store.buildCircumplexPoints()
    expect(pts).toHaveLength(1)
  })
})

// ── meanHcis ──────────────────────────────────────────────────────────────────

describe('SessionResultsStore.meanHcis', () => {
  it('calculates correct mean across frames', () => {
    const frames: NormalizedResults = {
      a: makeFrame(1000, { Attention: 40, Dvalence: 20, intensity: 60 }),
      b: makeFrame(2000, { Attention: 60, Dvalence: 40, intensity: 80 }),
    }
    const store = SessionResultsStore.fromNormalized(frames)
    const mean = store.meanHcis
    expect(mean['Attention']).toBeCloseTo(50)
    expect(mean['Dvalence']).toBeCloseTo(30)
    expect(mean['intensity']).toBeCloseTo(70)
  })

  it('returns empty object for empty store', () => {
    const store = SessionResultsStore.fromNormalized({})
    expect(store.meanHcis).toEqual({})
  })
})
