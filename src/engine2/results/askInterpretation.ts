import type { AnalyzeAnswer } from '@neurologyca/capture'

// The outcome of asking Engine for a capture's interpretation (client.analyze).
//  - ready:           the stored interpretation (status 'complete' or 'degraded').
//  - interpreting:    Engine is still writing it (202 / inProgress): ask again later.
//  - not-interpreted: the protocol is never interpreted (Measurement: 409
//                     PROTOCOL_NOT_ANALYSED). The normal end, not an error.
//  - failed:          Engine's analysis failed (AnalysisFailedError, or
//                     metadata.status 'failed'). Never ask again: every call
//                     regenerates it and is billed.
//  - error:           anything else (network, proxy): the indicators stay valid.
export type InterpretationOutcome =
  | { state: 'ready'; answer: AnalyzeAnswer }
  | { state: 'interpreting' }
  | { state: 'not-interpreted' }
  | { state: 'failed' }
  | { state: 'error'; error: unknown }

export const INTERPRETATION_TRIES = 4
export const INTERPRETATION_DEFAULT_WAIT_MS = 30_000

interface AskOptions {
  tries?: number
  wait?: (ms: number) => Promise<void>
  /** Stops waiting between tries (the page went away). */
  isCancelled?: () => boolean
}

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

function errorCode(e: unknown): string | null {
  return e && typeof e === 'object' && typeof (e as { code?: unknown }).code === 'string' ? (e as { code: string }).code : null
}

function conflictReason(e: unknown): string | null {
  return e && typeof e === 'object' && typeof (e as { reason?: unknown }).reason === 'string' ? (e as { reason: string }).reason : null
}

function metadataStatus(raw: unknown): string | null {
  const outer = (raw && typeof raw === 'object' ? raw : {}) as { payload?: unknown }
  const body = (outer.payload && typeof outer.payload === 'object' ? outer.payload : outer) as { metadata?: { status?: unknown } | null }
  return typeof body.metadata?.status === 'string' ? body.metadata.status : null
}

// Compare by code, never by message (DevLab: sdk/errors).
export function classifyAnalyzeError(e: unknown): InterpretationOutcome {
  const code = errorCode(e)
  if (code === 'E_ANALYSIS_FAILED') return { state: 'failed' }
  if (code === 'E_CONFLICT' && conflictReason(e) === 'PROTOCOL_NOT_ANALYSED') return { state: 'not-interpreted' }
  if (code === 'E_ANALYSIS_IN_PROGRESS') return { state: 'interpreting' }
  return { state: 'error', error: e }
}

// DevLab's askInterpretation (sdk/errors, "The 202 of the interpretation"):
// a 202 means "interpreting", never "no interpretation". Waits retryAfterMs
// (about 30 s when Engine does not say) and asks a few times at most.
// Never uses reAnalyze.
export async function askInterpretation(ask: () => Promise<AnalyzeAnswer>, opts: AskOptions = {}): Promise<InterpretationOutcome> {
  const { tries = INTERPRETATION_TRIES, wait = sleep, isCancelled = () => false } = opts
  for (let i = 1; ; i++) {
    let answer: AnalyzeAnswer
    try {
      answer = await ask()
    } catch (e) {
      return classifyAnalyzeError(e)
    }
    if (!answer.inProgress) {
      return metadataStatus(answer.raw) === 'failed' ? { state: 'failed' } : { state: 'ready', answer }
    }
    if (i >= tries || isCancelled()) return { state: 'interpreting' }
    await wait(answer.retryAfterMs ?? INTERPRETATION_DEFAULT_WAIT_MS)
    if (isCancelled()) return { state: 'interpreting' }
  }
}

/** metadata.status of a ready answer: 'degraded' is shown with a notice, but is never served from the cache. */
export function isDegraded(answer: AnalyzeAnswer): boolean {
  return metadataStatus(answer.raw) === 'degraded'
}

// Pairs pages must not ask Engine about again on their own. Only a 'complete'
// interpretation is served from Engine's cache: with 'failed' or 'degraded'
// every analyze() regenerates it and is billed (DevLab, results-and-interpretation,
// "ask once, never in a loop"); a protocol never interpreted (Measurement)
// has nothing to read. Per browser; best effort.
const FINAL_KEY = 'pulse-interpretation-final'

export type KnownOutcome = 'failed' | 'not-interpreted' | 'degraded'

function readFinal(): Record<string, KnownOutcome> {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(FINAL_KEY) ?? '{}')
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, KnownOutcome>) : {}
  } catch {
    return {}
  }
}

function writeFinal(map: Record<string, KnownOutcome>): void {
  try {
    localStorage.setItem(FINAL_KEY, JSON.stringify(map))
  } catch {
    // Storage full or blocked: at worst Engine is asked once more.
  }
}

export function knownFinalOutcome(pair: string): KnownOutcome | null {
  return readFinal()[pair] ?? null
}

// Remembers failed, never-interpreted and degraded outcomes. A 'complete'
// answer (e.g. after the person asked again for a degraded one) forgets the
// pair: from then on Engine serves it from the cache for free.
export function rememberFinalOutcome(pair: string, outcome: InterpretationOutcome): void {
  const map = readFinal()
  if (outcome.state === 'failed' || outcome.state === 'not-interpreted') {
    writeFinal({ ...map, [pair]: outcome.state })
  } else if (outcome.state === 'ready') {
    if (isDegraded(outcome.answer)) writeFinal({ ...map, [pair]: 'degraded' })
    else if (pair in map) {
      const { [pair]: _forgotten, ...rest } = map
      void _forgotten
      writeFinal(rest)
    }
  }
}
