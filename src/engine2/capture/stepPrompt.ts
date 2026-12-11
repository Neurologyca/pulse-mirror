import { describeStep, type PlanStep } from '@neurologyca/capture'
import { isAnswerStep } from './classifyStep'

// What a step shows and reads aloud, from the whole plan. Adapted from
// DevLab's stepPrompt (sdk/steps): only media bodies, never
// delivery.instructions or delivery.prompt.
//  - A question shows its own text and reads it aloud.
//  - An answer right after a question (media_from 'previous_step', Clarity,
//    Projected, Speech Hiring) keeps that question on screen; its own media,
//    if any, is a cue shown under it and never read aloud (the question was
//    already read on its own step).
//  - An answer with no question before it (Wellness) shows its own text,
//    which is the question, and reads it aloud.
//  - A step without media of its own borrows the previous step's text
//    (media_from 'previous_step') or the next one's (media_from 'next_step',
//    a silent reading step).
export interface StepPrompt {
  /** The main text on screen; null when the step has nothing to show. */
  text: string | null
  /** The step's own indication, under the question (an answer after a question). */
  cue: string | null
  readAloud: boolean
}

type MediaFrom = 'previous_step' | 'next_step' | null

// delivery.media_from is not typed in PlanStep (it arrives as unknown).
export function mediaFrom(step: PlanStep | undefined): MediaFrom {
  const value = (step?.delivery as { media_from?: unknown } | null | undefined)?.media_from
  return value === 'previous_step' || value === 'next_step' ? value : null
}

export function stepPrompt(steps: PlanStep[], index: number, lang: string): StepPrompt {
  const step = steps[index]
  if (!step) return { text: null, cue: null, readAloud: false }
  const prev = steps[index - 1]
  const next = steps[index + 1]
  const own = (s: PlanStep | undefined): string | null => (s ? describeStep(s, { lang }).text?.value ?? null : null)
  const answer = isAnswerStep(step)
  const from = mediaFrom(step)
  const mine = own(step)

  if (mine === null) {
    if (from === 'previous_step' && prev) {
      // The previous step already read its text: keep it on screen, silent.
      return { text: stepPrompt(steps, index - 1, lang).text, cue: null, readAloud: false }
    }
    if (from === 'next_step' && next) return { text: own(next), cue: null, readAloud: true }
    return { text: null, cue: null, readAloud: false }
  }

  if (answer && prev && !isAnswerStep(prev)) {
    // After a next_step reading step, that step already showed (and read)
    // this answer's own text.
    if (mediaFrom(prev) === 'next_step') return { text: mine, cue: null, readAloud: false }
    const question = stepPrompt(steps, index - 1, lang).text
    if (question !== null) return { text: question, cue: mine, readAloud: false }
  }
  return { text: mine, cue: null, readAloud: true }
}
