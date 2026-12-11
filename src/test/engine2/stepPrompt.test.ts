import { describe, it, expect } from 'vitest'
import { describeStep, type PlanStep } from '@neurologyca/capture'
import { stepPrompt } from '../../engine2/capture/stepPrompt'
import { classifyStep, transcribeStepTypes } from '../../engine2/capture/classifyStep'

// Plan steps shaped like Engine's development catalogue (2026-11-16): the
// fields Pulse reads, never real question texts.
function step(over: Partial<PlanStep> & { order: number; type: string }): PlanStep {
  return {
    description: null,
    category: null,
    minTimeSeconds: null,
    maxTimeSeconds: null,
    targetConstellationHciId: null,
    delivery: null,
    optional: null,
    expectsSpeech: null,
    presentationSeconds: null,
    rounds: null,
    phases: [],
    media: [],
    ...over,
  }
}

function text(pid: string, en: string, es: string) {
  return { pid, kind: 'text', location: null, body: { en, es } } as unknown as PlanStep['media'][number]
}

const question = (order: number, type: string, pres: number, max: number) =>
  step({
    order,
    type,
    category: 'question',
    minTimeSeconds: 5,
    maxTimeSeconds: max,
    presentationSeconds: pres,
    expectsSpeech: 'no',
    delivery: { response_clock: 'paused' } as PlanStep['delivery'],
    media: [text(`q${order}`, `Question ${order}`, `Pregunta ${order}`)],
  })

const answer = (order: number, type: string, own?: string) =>
  step({
    order,
    type,
    category: 'answer',
    minTimeSeconds: 20,
    maxTimeSeconds: 60,
    expectsSpeech: 'yes',
    delivery: { response_clock: 'running', media_from: 'previous_step' } as unknown as PlanStep['delivery'],
    media: own ? [text(`a${order}`, own, own)] : [],
  })

const clarity = [
  question(1, 'pressure_question_l1_q1', 20, 30),
  answer(2, 'pressure_response'),
  question(3, 'pressure_question_l1_q2', 20, 30),
  answer(4, 'pressure_response'),
]
const projected = [question(1, 'authenticity_question_l1_q1', 20, 30), answer(2, 'authenticity_response', 'Take your time')]
const speechHiring = [question(1, 'hiring_question_l1', 12, 12), answer(2, 'hiring_answer')]
const wellness = [
  step({
    order: 1,
    type: 'wellness_answer_ondemand',
    category: 'answer',
    minTimeSeconds: 20,
    maxTimeSeconds: 300,
    expectsSpeech: 'yes',
    delivery: { response_clock: 'running' } as PlanStep['delivery'],
    media: [text('w1', 'How are you feeling right now?', '¿Cómo te sientes ahora?')],
  }),
]
const measurement = [
  step({ order: 1, type: 'measurement_free', category: 'measurement', minTimeSeconds: 6, expectsSpeech: 'any', delivery: { response_clock: 'running' } as PlanStep['delivery'] }),
]

const kinds = (plan: PlanStep[]) => plan.map((s) => classifyStep(describeStep(s, { lang: 'en' }), s))

describe('Clarity Under Pressure', () => {
  it('shows the question as a question and keeps it on screen, silent, while answering', () => {
    expect(kinds(clarity)).toEqual(['question', 'response', 'question', 'response'])
    expect(stepPrompt(clarity, 0, 'en')).toEqual({ text: 'Question 1', cue: null, readAloud: true })
    expect(stepPrompt(clarity, 1, 'en')).toEqual({ text: 'Question 1', cue: null, readAloud: false })
    expect(stepPrompt(clarity, 3, 'es')).toEqual({ text: 'Pregunta 3', cue: null, readAloud: false })
  })

  it('transcribes only the answers', () => {
    expect(transcribeStepTypes(clarity)).toEqual(['pressure_response'])
  })
})

describe('Projected Authenticity', () => {
  it('shows the answer step own media as a cue under the question, never read aloud', () => {
    expect(kinds(projected)).toEqual(['question', 'response'])
    expect(stepPrompt(projected, 1, 'en')).toEqual({ text: 'Question 1', cue: 'Take your time', readAloud: false })
    expect(transcribeStepTypes(projected)).toEqual(['authenticity_response'])
  })
})

describe('Speech Hiring', () => {
  it('reads the question and keeps it during the answer', () => {
    expect(kinds(speechHiring)).toEqual(['question', 'response'])
    expect(stepPrompt(speechHiring, 0, 'en').readAloud).toBe(true)
    expect(stepPrompt(speechHiring, 1, 'en')).toMatchObject({ text: 'Question 1', readAloud: false })
    expect(transcribeStepTypes(speechHiring)).toEqual(['hiring_answer'])
  })
})

describe('Wellness', () => {
  it('shows and reads the answer step own media: it is the question', () => {
    expect(kinds(wellness)).toEqual(['response'])
    expect(stepPrompt(wellness, 0, 'es')).toEqual({ text: '¿Cómo te sientes ahora?', cue: null, readAloud: true })
    expect(transcribeStepTypes(wellness)).toEqual(['wellness_answer_ondemand'])
  })
})

describe('Measurement', () => {
  it('is a timed capture with nothing to show and nothing to transcribe', () => {
    expect(kinds(measurement)).toEqual(['timed'])
    expect(stepPrompt(measurement, 0, 'en')).toEqual({ text: null, cue: null, readAloud: false })
    expect(transcribeStepTypes(measurement)).toEqual([])
  })
})

describe('a silent reading step (media_from next_step)', () => {
  it('lends the next step text and the answer does not read it twice', () => {
    const plan = [
      step({ order: 1, type: 'read', expectsSpeech: 'no', delivery: { media_from: 'next_step' } as unknown as PlanStep['delivery'] }),
      { ...answer(2, 'reply', 'Tell us more'), delivery: { response_clock: 'running' } as PlanStep['delivery'] },
    ]
    expect(stepPrompt(plan, 0, 'en')).toEqual({ text: 'Tell us more', cue: null, readAloud: true })
    expect(stepPrompt(plan, 1, 'en')).toEqual({ text: 'Tell us more', cue: null, readAloud: false })
  })
})
