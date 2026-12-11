import { describe, it, expect } from 'vitest'
import { normalizeEngine2RawResults, readInterpretation } from '../../engine2/results/normalizeResults'
import { SessionResultsStore } from '../../lib/results/sessionResultsStore'

// Shape of GET /results/{up}/{pm} in DevLab's "HCIs and results".
const raw = {
  rawResults: {
    '1': {
      'frame-1': { hcis: { valence: -10, arousal: 60, Joy: 5, Stress_intens: 40 }, timestamp: 1000 },
      'frame-2': { hcis: { valence: 20, arousal: 40, Joy: 15 }, timestamp: 1200 },
    },
    '2': { 'frame-3': { hcis: { valence: 0, arousal: 50, Joy: 25 }, timestamp: 1400 } },
  },
  aggResults: { '1': { mean: { valence: 5 } } },
}

describe('normalizeEngine2RawResults', () => {
  it('flattens steps and frames, renames the axes and keeps gaps as gaps', () => {
    const norm = normalizeEngine2RawResults(raw)
    expect(Object.keys(norm)).toEqual(['1:frame-1', '1:frame-2', '2:frame-3'])
    expect(norm['1:frame-1']).toMatchObject({ timestamp: 1000, Valence: -10, Arousal: 60, Joy: 5, Stress_intens: 40 })
    expect('Stress_intens' in norm['1:frame-2']).toBe(false)
  })

  it('feeds the existing results store: time series and circumplex with Valence / Arousal', () => {
    const store = SessionResultsStore.fromNormalized(normalizeEngine2RawResults(raw))
    expect(store.hasData).toBe(true)
    expect(store.metrics).toContain('Joy')
    expect(store.buildTimeSeries().map((s) => s.t)).toEqual([1000, 1200, 1400])
    const points = store.buildCircumplexPoints({ preferValenceArousal: true })
    expect(points[0]).toEqual({ x: 45, y: 60 }) // valence -10 → x = (v + 100) / 2
  })

  it('answers an empty map before the capture completes', () => {
    expect(normalizeEngine2RawResults({ rawResults: {}, aggResults: {} })).toEqual({})
    expect(normalizeEngine2RawResults(null)).toEqual({})
  })
})

describe('readInterpretation', () => {
  it('reads headline, insight and the sections by key', () => {
    const it2 = readInterpretation(
      {
        interpretation: '# Title\n\nBody',
        structured_data: {
          insight: null,
          headline: 'Steady under pressure',
          sections: [
            { key: 'reading', title: 'Reading', body: 'You stayed calm.', severity: 'info' },
            { key: 'risk', title: 'Risk', body: 'Stress rose at the end.', severity: 'nonsense' },
            { title: 'no key', body: 'dropped' },
          ],
        },
      },
      null,
    )
    expect(it2.headline).toBe('Steady under pressure')
    expect(it2.insight).toBeNull()
    expect(it2.sections.map((s) => [s.key, s.severity])).toEqual([['reading', 'info'], ['risk', null]])
    expect(it2.text).toBe('# Title\n\nBody')
  })

  it('reads an answer wrapped in payload', () => {
    const it3 = readInterpretation(
      { payload: { interpretation: 'Body', structured_data: { headline: 'Calm', sections: [{ key: 'reading', body: 'Fine.' }] } } },
      null,
    )
    expect(it3.headline).toBe('Calm')
    expect(it3.sections.map((s) => s.key)).toEqual(['reading'])
    expect(it3.text).toBe('Body')
  })

  it('falls back to the outcome text when analyze returned nothing structured', () => {
    expect(readInterpretation(null, 'from outcome')).toEqual({ headline: null, insight: null, sections: [], text: 'from outcome', status: null })
  })
})
