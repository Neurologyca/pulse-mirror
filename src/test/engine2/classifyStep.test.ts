import { describe, it, expect } from 'vitest'
import type { StepFacts } from '@neurologyca/capture'
import { classifyStep, isUntimedStep } from '../../engine2/capture/classifyStep'

function facts(over: Partial<StepFacts>): StepFacts {
  return {
    order: 1,
    type: 'step',
    optional: null,
    expectsSpeech: null,
    minSeconds: null,
    maxSeconds: null,
    responseClock: null,
    deliveryMode: null,
    text: null,
    texts: [],
    assets: [],
    phases: [],
    rounds: null,
    bands: null,
    unknown: [],
    ...over,
  }
}

const question = facts({ type: 'hiring_question_l1', maxSeconds: 12, responseClock: 'paused', text: { mediaPid: 'm1', lang: 'es', value: '¿Por qué tú?' } })
const answer = facts({ order: 2, type: 'hiring_answer', maxSeconds: 60, responseClock: 'running' })

describe('classifyStep', () => {
  it('reads Speech Hiring as a question followed by a response', () => {
    expect(classifyStep(question)).toBe('question')
    expect(classifyStep(answer)).toBe('response')
  })

  it('treats a step with phases as breathing and one with assets as media', () => {
    expect(classifyStep(facts({ phases: [{ order: 1, phase: 'in', seconds: 4, mediaPid: null }] }))).toBe('breathing')
    expect(classifyStep(facts({ assets: [{ mediaPid: 'v', kind: 'asset', location: 'https://x/v.mp4' }] }))).toBe('media')
  })

  it('no longer takes a text without a clock as a response: it is something to read', () => {
    expect(classifyStep(facts({ text: { mediaPid: null, lang: 'en', value: 'Talk' } }))).toBe('question')
  })

  it('takes a step the catalogue marks as an answer as a response, with or without a clock', () => {
    const wellness = facts({ type: 'wellness_answer_ondemand', text: { mediaPid: 'w', lang: 'en', value: 'How are you?' } })
    expect(classifyStep(wellness, { category: 'answer', expectsSpeech: 'yes' })).toBe('response')
    expect(classifyStep(facts({ expectsSpeech: 'yes', text: { mediaPid: 'w', lang: 'en', value: 'x' } }))).toBe('response')
  })

  it('keeps a question as a question when the catalogue says it expects no speech', () => {
    expect(classifyStep(question, { category: 'question', expectsSpeech: 'no' })).toBe('question')
  })

  it('captures a step with only a duration (Measurement) as timed', () => {
    expect(classifyStep(facts({ type: 'measurement_free', minSeconds: 6, expectsSpeech: 'any' }), { category: 'measurement', expectsSpeech: 'any' })).toBe('timed')
  })

  it('captures a step with nothing to draw and no duration (baseline_camera) as an untimed timed step', () => {
    const baseline = facts({ type: 'baseline_camera', unknown: ['duration', 'text', 'responseClock'] })
    expect(classifyStep(baseline)).toBe('timed')
    expect(isUntimedStep(baseline, 'timed')).toBe(true)
    expect(isUntimedStep(facts({ type: 'measurement_free', minSeconds: 6 }), 'timed')).toBe(false)
  })
})
