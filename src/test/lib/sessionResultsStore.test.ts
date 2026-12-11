// SessionResultsStore tests.
//
// Covers fromNormalized, buildTimeSeries, buildCircumplexPoints, metrics list,
// time-range filtering, and exponential smoothing.

import { describe, it, expect } from 'vitest'
import { SessionResultsStore } from '../../lib/results/sessionResultsStore'
import type { NormalizedResults } from '../../lib/results/resultsNormalizer'

// ─── Helpers ──────────────────────────────────────────────────────────────────

function makeFrames(
  entries: Array<{ t: number; hcis: Record<string, number> }>,
): NormalizedResults {
  return Object.fromEntries(
    entries.map((e, i) => [
      `img${i}`,
      { timestamp: e.t, stepId: 's1', imageId: `img${i}`, ...e.hcis },
    ]),
  )
}

// ─── fromNormalized ───────────────────────────────────────────────────────────

describe('SessionResultsStore.fromNormalized', () => {
  it('returns empty store for empty input', () => {
    const store = SessionResultsStore.fromNormalized({})
    expect(store.hasData).toBe(false)
    expect(store.metrics).toEqual([])
  })

  it('returns empty store when all frames lack whitelisted HCI keys', () => {
    const frames = makeFrames([{ t: 100, hcis: { UnknownMetric: 5 } }])
    const store = SessionResultsStore.fromNormalized(frames)
    expect(store.hasData).toBe(false)
  })

  it('excludes metrics that are zero in all frames', () => {
    const frames = makeFrames([
      { t: 100, hcis: { Stress: 0, Joy: 5 } },
    ])
    const store = SessionResultsStore.fromNormalized(frames)
    expect(store.metrics).not.toContain('Stress')
    expect(store.metrics).toContain('Joy')
  })

  it('metrics list is sorted alphabetically', () => {
    const frames = makeFrames([{ t: 100, hcis: { Joy: 1, Anger: 2, Fear: 3 } }])
    const store = SessionResultsStore.fromNormalized(frames)
    expect(store.metrics).toEqual([...store.metrics].sort())
  })

  it('correctly computes startMs, endMs, spanMs', () => {
    const frames = makeFrames([
      { t: 1000, hcis: { Joy: 5 } },
      { t: 3000, hcis: { Joy: 8 } },
    ])
    const store = SessionResultsStore.fromNormalized(frames)
    expect(store.startMs).toBe(1000)
    expect(store.endMs).toBe(3000)
    expect(store.spanMs).toBe(2000)
  })
})

// ─── buildTimeSeries ──────────────────────────────────────────────────────────

describe('SessionResultsStore.buildTimeSeries', () => {
  it('returns empty array when store has no data', () => {
    expect(SessionResultsStore.fromNormalized({}).buildTimeSeries()).toEqual([])
  })

  it('returns samples in ascending timestamp order', () => {
    const frames = makeFrames([
      { t: 300, hcis: { Joy: 10 } },
      { t: 100, hcis: { Joy: 5 } },
      { t: 200, hcis: { Joy: 8 } },
    ])
    const ts = SessionResultsStore.fromNormalized(frames).buildTimeSeries()
    const times = ts.map(s => s.t)
    expect(times).toEqual([100, 200, 300])
  })

  it('each sample contains all whitelisted metrics', () => {
    const frames = makeFrames([
      { t: 100, hcis: { Attention: 5, Joy: 3 } },
      { t: 200, hcis: { Attention: 7, Joy: 6 } },
    ])
    const ts = SessionResultsStore.fromNormalized(frames).buildTimeSeries()
    for (const sample of ts) {
      expect(Object.keys(sample.values)).toEqual(expect.arrayContaining(['Attention', 'Joy']))
    }
  })

  it('filters by startMs and endMs', () => {
    const frames = makeFrames([
      { t: 100, hcis: { Joy: 5 } },
      { t: 500, hcis: { Joy: 8 } },
      { t: 900, hcis: { Joy: 3 } },
    ])
    const store = SessionResultsStore.fromNormalized(frames)
    const ts = store.buildTimeSeries({ startMs: 200, endMs: 800 })
    expect(ts).toHaveLength(1)
    expect(ts[0].t).toBe(500)
  })

  it('applies exponential smoothing (smoothing < 1)', () => {
    const frames = makeFrames([
      { t: 100, hcis: { Joy: 100 } },
      { t: 200, hcis: { Joy: 0   } },
    ])
    const store = SessionResultsStore.fromNormalized(frames)
    const ts = store.buildTimeSeries({ smoothing: 0.5 })
    // First sample: raw (prev=0, raw=100, smooth = 0 + (100-0)*0.5 = 50)
    expect(ts[0].values['Joy']).toBe(50)
    // Second sample: prev=50, raw=0, smooth = 50 + (0-50)*0.5 = 25
    expect(ts[1].values['Joy']).toBe(25)
  })

  it('clamps values to -100..100', () => {
    const frames = makeFrames([{ t: 100, hcis: { Joy: 150 } }])
    const ts = SessionResultsStore.fromNormalized(frames).buildTimeSeries()
    expect(ts[0].values['Joy']).toBe(100)
  })
})

// ─── buildCircumplexPoints ────────────────────────────────────────────────────

describe('SessionResultsStore.buildCircumplexPoints', () => {
  it('returns empty array when store has no data', () => {
    expect(SessionResultsStore.fromNormalized({}).buildCircumplexPoints()).toEqual([])
  })

  it('skips frames missing Dvalence or intensity', () => {
    const frames = makeFrames([
      { t: 100, hcis: { Dvalence: 50 } },              // missing intensity
      { t: 200, hcis: { intensity: 60 } },              // missing Dvalence
      { t: 300, hcis: { Dvalence: 20, intensity: 40 } }, // complete
    ])
    const pts = SessionResultsStore.fromNormalized(frames).buildCircumplexPoints()
    expect(pts).toHaveLength(1)
  })

  it('maps Dvalence -100..100 → x 0..100 and intensity → y', () => {
    const frames = makeFrames([
      { t: 100, hcis: { Dvalence: 0,   intensity: 50 } },
      { t: 200, hcis: { Dvalence: 100, intensity: 80 } },
      { t: 300, hcis: { Dvalence: -100, intensity: 20 } },
    ])
    const pts = SessionResultsStore.fromNormalized(frames).buildCircumplexPoints()
    expect(pts[0]).toEqual({ x: 50,  y: 50 })
    expect(pts[1]).toEqual({ x: 100, y: 80 })
    expect(pts[2]).toEqual({ x: 0,   y: 20 })
  })

  it('clamps Dvalence outside -100..100 before mapping', () => {
    const frames = makeFrames([
      { t: 100, hcis: { Dvalence: 200, intensity: 50 } },
    ])
    const pts = SessionResultsStore.fromNormalized(frames).buildCircumplexPoints()
    expect(pts[0].x).toBe(100)
  })

  it('filters by time range', () => {
    const frames = makeFrames([
      { t: 100, hcis: { Dvalence: 0, intensity: 10 } },
      { t: 500, hcis: { Dvalence: 0, intensity: 20 } },
    ])
    const store = SessionResultsStore.fromNormalized(frames)
    const pts = store.buildCircumplexPoints({ startMs: 300 })
    expect(pts).toHaveLength(1)
    expect(pts[0].y).toBe(20)
  })
})

// ─── meanHcis ─────────────────────────────────────────────────────────────────

describe('SessionResultsStore.meanHcis', () => {
  it('returns empty object for empty store', () => {
    expect(SessionResultsStore.fromNormalized({}).meanHcis).toEqual({})
  })

  it('averages values across frames', () => {
    const frames = makeFrames([
      { t: 100, hcis: { Attention: 10, Joy: 20 } },
      { t: 200, hcis: { Attention: 30, Joy: 40 } },
    ])
    const { meanHcis } = SessionResultsStore.fromNormalized(frames)
    expect(meanHcis['Attention']).toBe(20)
    expect(meanHcis['Joy']).toBe(30)
  })
})
