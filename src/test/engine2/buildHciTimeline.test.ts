import { describe, expect, it } from 'vitest'
import { buildHciTimeline } from '../../engine2/results/normalizeResults'

const frame = (ts: number, hcis: Record<string, unknown>) => ({ timestamp: ts, hcis })

describe('buildHciTimeline', () => {
  it('returns null without frames', () => {
    expect(buildHciTimeline({}, ['Joy'])).toBeNull()
    expect(buildHciTimeline({ rawResults: { 1: { a: frame(0, { Joy: 10 }) } } }, ['Joy'])).toBeNull()
  })

  it('bins frames of all steps in timestamp order', () => {
    const raw = {
      rawResults: {
        2: { c: frame(1000, { Joy: 30 }), d: frame(1500, { Joy: 30 }) },
        1: { a: frame(0, { Joy: 30 }), b: frame(500, { Joy: 30 }) },
      },
    }
    const tl = buildHciTimeline(raw, ['Joy'])!
    expect(tl.t).toEqual([0, 0.5, 1, 1.5])
    expect(tl.durationS).toBe(1.5)
    expect(tl.series.Joy).toEqual([30, 30, 30, 30])
  })

  it('interpolates gaps instead of reading them as zero', () => {
    const raw = { rawResults: { 1: { a: frame(0, { Joy: 0 }), b: frame(500, {}), c: frame(1000, { Joy: 60 }) } } }
    const tl = buildHciTimeline(raw, ['Joy'], 500)!
    // Raw bins [0, gap→30, 60], then 3-bin moving average.
    expect(tl.series.Joy).toEqual([15, 30, 45])
  })

  it('draws Attention (0 or 1 per frame) as the % of frames with attention, the rest as reported', () => {
    const raw = { rawResults: { 1: { a: frame(0, { Attention: 1, Joy: 40 }), b: frame(500, { Attention: 1, Joy: 40 }) } } }
    const tl = buildHciTimeline(raw, ['Attention', 'Joy'])!
    expect(tl.series.Attention).toEqual([100, 100])
    expect(tl.series.Joy).toEqual([40, 40])
  })

  it('skips keys that never appear', () => {
    const raw = { rawResults: { 1: { a: frame(0, { Joy: 5 }), b: frame(500, { Joy: 5 }) } } }
    const tl = buildHciTimeline(raw, ['Joy', 'Fear'])!
    expect(Object.keys(tl.series)).toEqual(['Joy'])
  })
})
