import { describe, it, expect } from 'vitest'
import {
  HCI_GROUPS,
  PUBLIC_HCIS,
  displayIndicator,
  groupIndicators,
  groupByQuestion,
  isWellnessContext,
  meansOverSteps,
  readInterpretationExtras,
  readSpeech,
  stepOrders,
} from '../../engine2/results/resultsView'

const frame = (hcis: Record<string, number>) => ({ timestamp: 0, hcis })

describe('readInterpretationExtras', () => {
  it('reads the Preview fields when they arrive, public indicators only', () => {
    const raw = {
      payload: {
        audience_applied: 'candidate',
        structured_data: {
          primary_emotion: { term: 'Anticipation' },
          selected_ehcis: [
            { id: 'stress_intensity', measured_value: 41.2 },
            { id: 'motivation', measured_value: 3 },
            { id: 'Attention', measured_value: 0.83 },
          ],
          pairs: [{ index: 1 }],
        },
      },
    }
    expect(readInterpretationExtras(raw)).toEqual({
      primaryEmotion: 'Anticipation',
      relevant: [
        { key: 'Stress_intens', value: 41.2 },
        { key: 'Attention', value: 0.83 },
      ],
      audienceApplied: 'candidate',
      pairs: [{ index: 1 }],
    })
  })

  it('works without any of them (default reading, nothing relevant)', () => {
    expect(readInterpretationExtras({ audience_applied: null })).toEqual({ primaryEmotion: null, relevant: [], audienceApplied: null, pairs: [] })
    expect(readInterpretationExtras(null).audienceApplied).toBeUndefined()
  })
})

describe('displayIndicator', () => {
  it('shows Attention as % of frames and the 0..100 indices without "%"', () => {
    expect(displayIndicator('Attention', 0.83)).toEqual({ value: 83, unit: '%' })
    expect(displayIndicator('Stress_intens', 41)).toEqual({ value: 41, unit: null })
  })
})

describe('groupByQuestion', () => {
  it('pairs a question step with the answer that follows it (pairs, question_from_preceding_step)', () => {
    const groups = groupByQuestion({
      pairs: [
        { index: 1, status: 'incomplete', notes: ['question_from_preceding_step'], windows: { closing: { order: 2 } } },
        { index: 2, status: 'complete', windows: { opening: { order: 3 }, closing: { order: 4 } } },
        { index: 3, status: 'weird', windows: { opening: { order: 5 }, closing: { order: 6 } } },
      ],
      speech: { '1': { questionText: 'Q1' }, '2': { transcript: 'A1' }, '3': { questionText: 'Q2' }, '4': { transcript: 'A2' } },
      orders: [1, 2, 3, 4],
    })
    expect(groups.map((g) => [g.n, g.questionText, g.transcript, g.steps.map((s) => s.order)])).toEqual([
      [1, 'Q1', 'A1', [1, 2]],
      [2, 'Q2', 'A2', [3, 4]],
    ])
  })

  it('falls back to speech when pairs do not arrive, and keeps a question without answer', () => {
    const groups = groupByQuestion({
      speech: { '1': { questionText: 'Q1' }, '2': { transcript: 'A1' }, '3': { questionText: 'Q2' } },
      orders: [1, 2, 3],
    })
    expect(groups.map((g) => [g.questionText, g.transcript])).toEqual([
      ['Q1', 'A1'],
      ['Q2', null],
    ])
  })

  it('reads Wellness (one answer step that carries its question)', () => {
    const groups = groupByQuestion({ speech: { '1': { questionText: 'How are you?', transcript: 'Fine' } }, orders: [1] })
    expect(groups).toEqual([{ n: 1, steps: [{ order: 1, role: 'single' }], questionText: 'How are you?', transcript: 'Fine', answerOrder: 1 }])
  })

  it('gives nothing without pairs or speech', () => {
    expect(groupByQuestion({ orders: [1, 2] })).toEqual([])
  })
})

describe('meansOverSteps', () => {
  it('averages every frame of the steps, never the step means, and leaves missing keys out', () => {
    const raw = {
      rawResults: {
        '1': { a: frame({ Joy: 10 }), b: frame({ Joy: 20 }), c: frame({ Joy: 30 }) },
        '2': { d: frame({ Joy: 100 }) },
      },
    }
    expect(meansOverSteps(raw, [1, 2], ['Joy', 'Fear'])).toEqual([{ key: 'Joy', value: 40 }])
  })
})

describe('readSpeech, stepOrders and isWellnessContext', () => {
  it('read /results and protocol names', () => {
    expect(readSpeech({ speech: { '1': { transcript: 'x' } } })).toEqual({ '1': { transcript: 'x' } })
    expect(readSpeech({})).toBeNull()
    expect(stepOrders({ aggResults: { '2': {}, '1': {} } })).toEqual([1, 2])
    expect(stepOrders({ rawResults: { '3': {} } })).toEqual([3])
    expect(isWellnessContext('wellness')).toBe(true)
    expect(isWellnessContext('wellness_mental_health')).toBe(true)
    // Never by name: a "check-in" of another context is not Wellness.
    expect(isWellnessContext('sport_player_wellness')).toBe(false)
    expect(isWellnessContext(null)).toBe(false)
  })
})

describe('groupIndicators', () => {
  it('puts every public indicator in exactly one group', () => {
    const grouped = HCI_GROUPS.flatMap((g) => g.keys)
    expect(new Set(grouped).size).toBe(grouped.length)
    expect([...grouped].sort()).toEqual(PUBLIC_HCIS.map((h) => h.key).sort())
  })

  it('keeps group order, drops empty groups and ignores unknown keys', () => {
    const out = groupIndicators([
      { key: 'Stress_intens', value: 60 },
      { key: 'Joy', value: 10 },
      { key: 'Attention', value: 1 },
      { key: 'Fear', value: 2 },
      { key: 'Motivation', value: 5 },
    ])
    expect(out.map((g) => g.id)).toEqual(['attention', 'emotions', 'mood'])
    expect(out[1].items.map((d) => d.key)).toEqual(['Joy', 'Fear'])
  })
})
