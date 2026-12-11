import { describe, it, expect } from 'vitest'
import { describeStep } from '@neurologyca/capture'
import { parsePlanSteps } from '../../engine2/capture/planSteps'
import { classifyStep, transcribeStepTypes } from '../../engine2/capture/classifyStep'

// The body of GET /user-protocols/{up}/mechanics/{pm}, as in Engine's OpenAPI,
// shaped like the Speech Hiring guide (question read, then answer).
const body = {
  userProtocolId: 'up',
  protocolMechanicId: 'pm',
  order: 1,
  mechanic: {
    name: 'HIRING_INTERVIEW_BATTERY',
    flowMode: 'fixed',
    steps: [
      {
        order: 2,
        type: 'hiring_answer',
        minTimeSeconds: null,
        maxTimeSeconds: 60,
        delivery: { mode: 'response', response_clock: 'running' },
        media: [],
      },
      {
        order: 1,
        type: 'hiring_question_l1',
        maxTimeSeconds: 12,
        delivery: { mode: 'prompt', response_clock: 'paused' },
        media: [{ pid: 'm1', kind: 'text', location: null, body: { es: '¿Por qué este puesto?', en: 'Why this job?' } }],
      },
      { type: 'broken-without-order' },
    ],
  },
}

describe('parsePlanSteps', () => {
  it('returns the steps in order, fills absent fields and drops malformed ones', () => {
    const steps = parsePlanSteps(body)
    expect(steps.map((s) => s.order)).toEqual([1, 2])
    expect(steps[0]).toMatchObject({ description: null, phases: [], optional: null })
  })

  it('feeds describeStep so Pulse can tell the question from the answer', () => {
    const facts = parsePlanSteps(body).map((s) => describeStep(s, { lang: 'es' }))
    expect(facts[0].responseClock).toBe('paused')
    expect(facts[0].text?.value).toBe('¿Por qué este puesto?')
    expect(facts.map((f) => classifyStep(f))).toEqual(['question', 'response'])
    // An older catalogue that says nothing about speech: the answer steps.
    expect(transcribeStepTypes(parsePlanSteps(body))).toEqual(['hiring_answer'])
  })

  it('keeps the whole step, so expectsSpeech and presentationSeconds survive', () => {
    const withSpeech = {
      mechanic: {
        steps: [
          { order: 1, type: 'pressure_question_l1', category: 'question', expectsSpeech: 'no', presentationSeconds: 20, extra: 'kept' },
          { order: 2, type: 'pressure_response', category: 'answer', expectsSpeech: 'yes' },
        ],
      },
    }
    const steps = parsePlanSteps(withSpeech)
    expect(steps[0]).toMatchObject({ expectsSpeech: 'no', presentationSeconds: 20, extra: 'kept' })
    expect(steps[1]).toMatchObject({ expectsSpeech: 'yes', presentationSeconds: null })
    expect(transcribeStepTypes(steps)).toEqual(['pressure_response'])
  })

  it('answers an empty plan for an unexpected body', () => {
    expect(parsePlanSteps(null)).toEqual([])
    expect(parsePlanSteps({ mechanic: {} })).toEqual([])
  })
})
