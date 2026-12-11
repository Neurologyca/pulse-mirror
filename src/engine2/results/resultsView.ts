// What the Engine 2 results page shows beyond the fixed indicators, adapted
// from DevLab's tested modules (guides/show-results, show-results.mjs and
// group-by-question.mjs). pairs, primary_emotion, selected_ehcis and speech are
// Preview fields: today they only arrive from the development Engine and may
// change, so every reader here tolerates their absence.

type Obj = Record<string, unknown>
const isObj = (x: unknown): x is Obj => !!x && typeof x === 'object' && !Array.isArray(x)
const str = (x: unknown): string | null => (typeof x === 'string' && x.trim() ? x : null)
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '')

// DevLab's public indicators, by their /results key (case-sensitive) and name.
// Nothing outside this list is ever drawn (technical keys, Motivation, the
// indicators that need previous sessions).
export const PUBLIC_HCIS: readonly { key: string; name: string }[] = [
  { key: 'Attention', name: 'Attention' },
  { key: 'effective_active_attention', name: 'Effective Active Attention' },
  { key: 'workload_model', name: 'Workload' },
  { key: 'Coherence', name: 'Coherence' },
  { key: 'Comprehension', name: 'Comprehension' },
  { key: 'Confusion', name: 'Confusion' },
  { key: 'Joy', name: 'Joy' },
  { key: 'Sadness', name: 'Sadness' },
  { key: 'Surprise', name: 'Surprise' },
  { key: 'Anger', name: 'Anger' },
  { key: 'Disgust', name: 'Disgust' },
  { key: 'Fear', name: 'Fear' },
  { key: 'Neutral', name: 'Neutral' },
  { key: 'Anticipation', name: 'Anticipation' },
  { key: 'Anxiety', name: 'Anxiety' },
  { key: 'Awe', name: 'Awe' },
  { key: 'Contempt', name: 'Contempt' },
  { key: 'Curiosity', name: 'Curiosity' },
  { key: 'Cynicism', name: 'Cynicism' },
  { key: 'Delight', name: 'Delight' },
  { key: 'Despair', name: 'Despair' },
  { key: 'Disapproval', name: 'Disapproval' },
  { key: 'Envy', name: 'Envy' },
  { key: 'Guilt', name: 'Guilt' },
  { key: 'Hope', name: 'Hope' },
  { key: 'Love', name: 'Love' },
  { key: 'Morbidness', name: 'Morbidness' },
  { key: 'Outrage', name: 'Outrage' },
  { key: 'Pessimism', name: 'Pessimism' },
  { key: 'Pride', name: 'Pride' },
  { key: 'Remorse', name: 'Remorse' },
  { key: 'Shame', name: 'Shame' },
  { key: 'Submission', name: 'Submission' },
  { key: 'Trust', name: 'Trust' },
  { key: 'Unbelief', name: 'Unbelief' },
  { key: 'valence', name: 'Valence' },
  { key: 'arousal', name: 'Arousal' },
  { key: 'Interest', name: 'Interest' },
  { key: 'Frustration', name: 'Frustration' },
  { key: 'Rejection', name: 'Rejection' },
  { key: 'Stress_intens', name: 'Stress intensity' },
]

export interface IndicatorValue {
  key: string
  value: number
}

// DevLab's indicator groups, in display order (i18n: engine2.results.groups.<id>).
export const HCI_GROUPS: readonly { id: string; keys: readonly string[] }[] = [
  { id: 'attention', keys: ['Attention', 'effective_active_attention'] },
  { id: 'cognition', keys: ['workload_model', 'Coherence', 'Comprehension', 'Confusion'] },
  { id: 'emotions', keys: ['Joy', 'Sadness', 'Surprise', 'Anger', 'Disgust', 'Fear', 'Neutral'] },
  {
    id: 'complexEmotions',
    keys: [
      'Anticipation', 'Anxiety', 'Awe', 'Contempt', 'Curiosity', 'Cynicism', 'Delight', 'Despair', 'Disapproval', 'Envy', 'Guilt',
      'Hope', 'Love', 'Morbidness', 'Outrage', 'Pessimism', 'Pride', 'Remorse', 'Shame', 'Submission', 'Trust', 'Unbelief',
    ],
  },
  { id: 'circumplex', keys: ['valence', 'arousal'] },
  { id: 'mood', keys: ['Interest', 'Frustration', 'Rejection', 'Stress_intens'] },
]

/** Indicators split into HCI_GROUPS (group order, then the group's own order); empty groups left out. */
export function groupIndicators(list: readonly IndicatorValue[]): { id: string; items: IndicatorValue[] }[] {
  const byKey = new Map(list.map((d) => [d.key, d]))
  return HCI_GROUPS.map((g) => ({ id: g.id, items: g.keys.flatMap((k) => (byKey.has(k) ? [byKey.get(k)!] : [])) })).filter(
    (g) => g.items.length > 0,
  )
}

/**
 * How an indicator is displayed. Attention is 0 or 1 per frame and its mean is
 * the fraction of frames with attention (0..1): shown as a percentage of
 * frames (× 100, "%"). The other indices run 0..100 (Valence -100..100) and
 * are not percentages: no "%" (DevLab pitfall attention-on-0-100-axis).
 */
export function displayIndicator(key: string, value: number): { value: number; unit: '%' | null } {
  return key === 'Attention' ? { value: value * 100, unit: '%' } : { value, unit: null }
}

export interface InterpretationExtras {
  /** structured_data.primary_emotion.term: a catalogue term in English, shown as it comes. */
  primaryEmotion: string | null
  /** selected_ehcis[]: the context's relevant indicators (public only), whole-session values. */
  relevant: IndicatorValue[]
  /** audience_applied: the audience Engine applied; null = the default reading; undefined = not reported. */
  audienceApplied: string | null | undefined
  /** structured_data.pairs[] (results per question). */
  pairs: unknown[]
}

function bodyOf(raw: unknown): Obj {
  const outer = isObj(raw) ? raw : {}
  return isObj(outer.payload) ? outer.payload : outer
}

export function readInterpretationExtras(raw: unknown): InterpretationExtras {
  const outer = isObj(raw) ? raw : {}
  const body = bodyOf(raw)
  const sd = isObj(body.structured_data) ? body.structured_data : {}
  const applied = 'audience_applied' in outer ? outer.audience_applied : 'audience_applied' in body ? body.audience_applied : undefined
  return {
    primaryEmotion: str(isObj(sd.primary_emotion) ? sd.primary_emotion.term : null),
    relevant: relevantOf(sd.selected_ehcis),
    audienceApplied: applied === undefined ? undefined : typeof applied === 'string' && applied.trim() ? applied : null,
    pairs: Array.isArray(sd.pairs) ? sd.pairs : [],
  }
}

// selected_ehcis ids are not /results keys: matched with the key or the name,
// ignoring case and anything not a letter or digit (stress_intensity → Stress_intens).
function relevantOf(list: unknown): IndicatorValue[] {
  const out: IndicatorValue[] = []
  const seen = new Set<string>()
  for (const e of Array.isArray(list) ? list : []) {
    if (!isObj(e) || typeof e.id !== 'string' || typeof e.measured_value !== 'number' || !Number.isFinite(e.measured_value)) continue
    const id = norm(e.id)
    const h = PUBLIC_HCIS.find((p) => norm(p.key) === id || norm(p.name) === id)
    if (!h || seen.has(h.key)) continue
    seen.add(h.key)
    out.push({ key: h.key, value: e.measured_value })
  }
  return out
}

// ── Results per question ─────────────────────────────────────────────────────

export interface StepSpeech {
  questionText?: string
  transcript?: string
}

export type QuestionStepRole = 'question' | 'answer' | 'opening' | 'closing' | 'single'

export interface QuestionGroup {
  n: number
  steps: { order: number; role: QuestionStepRole }[]
  questionText: string | null
  transcript: string | null
  answerOrder: number | null
}

/** /results speech (Preview, development Engine only): per step order. */
export function readSpeech(resultsRaw: unknown): Record<string, StepSpeech> | null {
  const sp = isObj(resultsRaw) ? resultsRaw.speech : null
  return isObj(sp) ? (sp as Record<string, StepSpeech>) : null
}

/** The step orders /results carries (aggResults, else rawResults). */
export function stepOrders(resultsRaw: unknown): number[] {
  const r = isObj(resultsRaw) ? resultsRaw : {}
  const src = isObj(r.aggResults) && Object.keys(r.aggResults).length ? r.aggResults : isObj(r.rawResults) ? r.rawResults : {}
  return Object.keys(src)
    .map(Number)
    .filter((o) => Number.isInteger(o) && o >= 1)
    .sort((a, b) => a - b)
}

// DevLab's groupByQuestion. pairs: structured_data.pairs (Preview); speech:
// from /results; orders: the steps read.
export function groupByQuestion({ pairs = [], speech = null, orders }: { pairs?: unknown[]; speech?: Record<string, StepSpeech> | null; orders: number[] }): QuestionGroup[] {
  const ok = (x: unknown): x is number => typeof x === 'number' && Number.isInteger(x) && x >= 1
  const have = new Set(orders)
  const used = new Set<number>()
  const out: Omit<QuestionGroup, 'n'>[] = []
  const sp = (o: number): StepSpeech => (speech?.[String(o)] && isObj(speech[String(o)]) ? speech[String(o)] : {})
  const add = (steps: QuestionGroup['steps'], questionText: string | null, transcript: string | null, answerOrder: number | null) =>
    out.push({ steps, questionText, transcript, answerOrder })

  for (const p of pairs) {
    if (!isObj(p)) continue
    const windows = isObj(p.windows) ? p.windows : {}
    const closing = isObj(windows.closing) ? windows.closing.order : undefined
    const opening = isObj(windows.opening) ? windows.opening.order : undefined
    const prev = p.status === 'incomplete' && ok(closing) && closing > 1 && Array.isArray(p.notes) && p.notes.includes('question_from_preceding_step')
    const o = prev ? (closing as number) - 1 : opening
    const c = closing
    if (!ok(p.index) || (!prev && p.status !== 'complete')) continue
    if (!ok(o) || !ok(c) || o > c) continue
    if (!have.has(o) || !have.has(c) || used.has(o) || used.has(c)) continue
    used.add(o)
    used.add(c)
    const roles: [QuestionStepRole, QuestionStepRole] = speech ? ['question', 'answer'] : ['opening', 'closing']
    add([{ order: o, role: roles[0] }, { order: c, role: roles[1] }], sp(o).questionText ?? null, sp(c).transcript ?? null, c)
  }

  const rest = speech ? orders.filter((o) => !used.has(o)).sort((a, b) => a - b) : []
  for (let k = 0; k < rest.length; k++) {
    const o = rest[k]
    const next = rest[k + 1]
    const q = sp(o).questionText
    const t = sp(o).transcript
    if (q && (t || orders.length === 1)) add([{ order: o, role: 'single' }], q, t ?? null, o)
    else if (q && next === o + 1 && ((sp(next).transcript && !sp(next).questionText) || sp(next).questionText === q)) {
      add([{ order: o, role: 'question' }, { order: next, role: 'answer' }], q, sp(next).transcript ?? null, next)
      k++
    } else if (q) add([{ order: o, role: 'question' }], q, null, null)
    else if (t) add([{ order: o, role: 'answer' }], null, t, o)
  }
  out.sort((a, b) => a.steps[0].order - b.steps[0].order)
  return out.map((g, i) => ({ n: i + 1, ...g }))
}

/**
 * Mean of each key over every frame of the given steps (rawResults), dividing
 * by the frames that carry the key: never the mean of step means. A key no
 * frame carries is left out (a gap, never a zero).
 */
export function meansOverSteps(resultsRaw: unknown, orders: number[], keys: readonly string[]): IndicatorValue[] {
  const raw = isObj(resultsRaw) && isObj(resultsRaw.rawResults) ? resultsRaw.rawResults : {}
  const sums = new Map<string, { s: number; c: number }>()
  for (const o of orders) {
    const frames = raw[String(o)]
    if (!isObj(frames)) continue
    for (const frame of Object.values(frames)) {
      const hcis = isObj(frame) && isObj(frame.hcis) ? frame.hcis : null
      if (!hcis) continue
      for (const k of keys) {
        const v = hcis[k]
        if (typeof v !== 'number' || !Number.isFinite(v)) continue
        const acc = sums.get(k) ?? { s: 0, c: 0 }
        acc.s += v
        acc.c++
        sums.set(k, acc)
      }
    }
  }
  return keys.filter((k) => sums.has(k)).map((k) => ({ key: k, value: sums.get(k)!.s / sums.get(k)!.c }))
}

// The Wellness interpretation contexts: the new one ("Wellness Check-in") and
// the old Wellness Mental Health ("WMH Check-in"), whose sessions can still be
// in the history. Decided by the protocol's context, never by its name. Used to
// show the crisis help, which Wellness requires always in plain sight.
const WELLNESS_CONTEXT_IDS = new Set(['wellness', 'wellness_mental_health'])

export function isWellnessContext(contextId: string | null | undefined): boolean {
  return !!contextId && WELLNESS_CONTEXT_IDS.has(contextId)
}
