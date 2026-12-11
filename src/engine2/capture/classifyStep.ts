import { describeStep, type PlanStep, type StepFacts } from '@neurologyca/capture'

// How Pulse draws a plan step. Decided from what the catalogue says about the
// step (describeStep and the plan step), never from the name of its type:
// DevLab, "Steps and marking" ("Decide per protocol, never by the name of the
// step type").
export type StepKind =
  | 'question'   // a text to read (or hear), shown for its presentation time
  | 'response'   // the person answers; closed by a button or by its maximum
  | 'media'      // an image or a video from the plan's media
  | 'breathing'  // a paced exercise with phases
  | 'timed'      // no text: just capture for a while (e.g. Measurement)
  | 'unsupported'

/** What classifyStep reads from the plan step beyond StepFacts (category is not in StepFacts). */
export type StepCatalogFields = Pick<PlanStep, 'category' | 'expectsSpeech'>

/** An answer step: the catalogue says so by category or by expecting speech. */
export function isAnswerStep(step: StepCatalogFields | null | undefined, facts?: StepFacts): boolean {
  return step?.category === 'answer' || step?.expectsSpeech === 'yes' || facts?.expectsSpeech === 'yes'
}

export function classifyStep(facts: StepFacts, step?: StepCatalogFields | null): StepKind {
  if (facts.phases.length > 0) return 'breathing'
  if (facts.assets.length > 0) return 'media'
  if (isAnswerStep(step, facts)) return 'response'
  if (facts.text && facts.responseClock === 'paused') return 'question'
  // A running clock is an answer window only when the step has a text or the
  // catalogue says nothing about speech (an older catalogue). Measurement's
  // step runs its clock but expects 'any' speech: a timed capture, not "answer now".
  const speechUnknown = facts.expectsSpeech === null || facts.expectsSpeech === undefined
  if (facts.responseClock === 'running' && (facts.text || speechUnknown)) return 'response'
  // A text the catalogue does not mark as an answer is something to read.
  // (Before 2026-11-16 a text without a clock was taken as a response, which
  // in Clarity and Projected showed the question as "answer now" and
  // transcribed it: DevLab pitfall question-shown-as-answer.)
  if (facts.text) return 'question'
  if (facts.minSeconds !== null || facts.maxSeconds !== null) return 'timed'
  // Nothing to draw and no duration (e.g. baseline_camera, which the catalogue
  // gives no duration_seconds): a camera capture for the SDK's timer default,
  // as <neuro-capture> does. Replaces the 2026-10-20 "unsupported" error, which
  // let the person skip the step at once and capture almost nothing.
  return 'timed'
}

// Length of a timed step the catalogue gives no duration at all: the SDK's
// default for a timer step (CHANGELOG, "30 s por defecto").
export const UNTIMED_STEP_MS = 30_000

/** A timed step with no duration in the catalogue: it runs on UNTIMED_STEP_MS and cannot be skipped. */
export function isUntimedStep(facts: StepFacts, kind: StepKind): boolean {
  return kind === 'timed' && facts.minSeconds === null && facts.maxSeconds === null
}

// Steps whose speech the interpretation reads: the plan's steps with
// expectsSpeech 'yes' (never the questions, never Measurement's 'any').
// Transcription is configured on the client before the capture starts, so it
// is computed from the plan. Only when the catalogue says nothing about speech
// for any step (an older catalogue) does it fall back to the answer steps.
export function transcribeStepTypes(steps: PlanStep[]): string[] {
  const saysSpeech = steps.some((s) => s.expectsSpeech !== null && s.expectsSpeech !== undefined)
  const voice = saysSpeech
    ? steps.filter((s) => s.expectsSpeech === 'yes')
    : steps.filter((s) => s.category === 'answer' || classifyStep(describeStep(s), s) === 'response')
  return [...new Set(voice.map((s) => s.type))]
}

// Cap for a step the catalogue gives no maximum for, so a forgotten tab never
// captures forever.
export const DEFAULT_STEP_CAP_MS = 120_000
