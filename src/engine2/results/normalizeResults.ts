import type { NormalizedResults } from '../../lib/results/resultsNormalizer'

// Engine 2.0 names the two axes in lower case; Pulse's charts (and the
// circumplex) read them as Valence / Arousal.
const KEY_RENAMES: Record<string, string> = { valence: 'Valence', arousal: 'Arousal' }

// GET /results/{up}/{pm} → rawResults[step][frameId] = { hcis, timestamp }.
// Flattens it to Pulse's normalized frame map (frameId → { timestamp, ...hcis }),
// the input of SessionResultsStore.fromNormalized. A missing key is a gap, never
// a zero (DevLab, "HCIs and results"), so absent values are simply not copied.
export function normalizeEngine2RawResults(raw: unknown): NormalizedResults {
  const rawResults = (raw as { rawResults?: unknown } | null)?.rawResults
  const out: NormalizedResults = {}
  if (!rawResults || typeof rawResults !== 'object') return out

  for (const [step, frames] of Object.entries(rawResults as Record<string, unknown>)) {
    if (!frames || typeof frames !== 'object') continue
    for (const [frameId, frame] of Object.entries(frames as Record<string, unknown>)) {
      const f = frame as { hcis?: Record<string, unknown>; timestamp?: unknown }
      if (typeof f?.timestamp !== 'number' || !f.hcis) continue
      const entry: Record<string, unknown> = { timestamp: f.timestamp, stepId: step }
      for (const [k, v] of Object.entries(f.hcis)) {
        if (typeof v === 'number' && Number.isFinite(v)) entry[KEY_RENAMES[k] ?? k] = v
      }
      out[`${step}:${frameId}`] = entry as NormalizedResults[string]
    }
  }
  return out
}

// Public indicators shown as donuts when present (DevLab public catalogue;
// payload spelling, e.g. Stress_intens for Stress intensity).
// Each has its --hci-* colour in src/index.css.
export const DONUT_HCIS = ['Stress_intens', 'Coherence', 'Confusion', 'Frustration', 'Interest', 'Rejection'] as const

export interface InterpretationSection {
  key: string
  title: string
  body: string
  severity: 'info' | 'watch' | 'alert' | null
}

export interface Interpretation {
  headline: string | null
  insight: string | null
  sections: InterpretationSection[]
  text: string | null
  /** metadata.status: 'complete', 'degraded' (shown with a notice) or 'failed' (never shown). */
  status: string | null
}

// POST /analyze → interpretation + structured_data { insight, headline, sections[] }.
// Sections are matched by key, never by title (titles are written per audience).
export function readInterpretation(raw: unknown, fallbackText: string | null): Interpretation {
  // The answer may come wrapped in `payload` (the SDK's analyze() unwraps it
  // for `interpretation` but returns the raw body).
  const outer = (raw && typeof raw === 'object' ? raw : {}) as { payload?: unknown }
  const body = (outer.payload && typeof outer.payload === 'object' ? outer.payload : outer) as {
    interpretation?: unknown
    structured_data?: unknown
    metadata?: { status?: unknown } | null
  }
  const sd = (body.structured_data ?? {}) as { insight?: unknown; headline?: unknown; sections?: unknown }
  const sections = Array.isArray(sd.sections)
    ? (sd.sections as Record<string, unknown>[])
        .filter((s) => typeof s?.key === 'string' && typeof s?.body === 'string')
        .map((s) => ({
          key: s.key as string,
          title: typeof s.title === 'string' ? s.title : '',
          body: s.body as string,
          severity: (['info', 'watch', 'alert'].includes(s.severity as string) ? s.severity : null) as InterpretationSection['severity'],
        }))
    : []
  return {
    headline: typeof sd.headline === 'string' ? sd.headline : null,
    insight: typeof sd.insight === 'string' ? sd.insight : null,
    sections,
    text: typeof body.interpretation === 'string' ? body.interpretation : fallbackText,
    status: typeof body.metadata?.status === 'string' ? body.metadata.status : null,
  }
}

// Emotional HCIs drawn on the results timeline (HciPlayback).
export const TIMELINE_HCIS = ['Anger', 'Attention', 'Disgust', 'Fear', 'Joy', 'Sadness', 'Surprise'] as const

export interface HciTimeline {
  /** Bin start, in seconds from the first frame. */
  t: number[]
  /** One value per bin (0..100), gaps interpolated, lightly smoothed. */
  series: Record<string, number[]>
  durationS: number
}

// rawResults → evenly binned series for the playback timeline. Frames of all
// steps are joined in timestamp order. A key missing in a bin is a gap (never
// a zero): gaps are linearly interpolated for drawing, ends hold the nearest
// value. Values are drawn as reported, except Attention (0 or 1 per frame), drawn
// as the % of each bin's frames with attention (× 100).
export function buildHciTimeline(raw: unknown, keys: readonly string[], binMs = 500): HciTimeline | null {
  const rawResults = (raw as { rawResults?: unknown } | null)?.rawResults
  if (!rawResults || typeof rawResults !== 'object') return null
  const frames: { ts: number; hcis: Record<string, unknown> }[] = []
  for (const steps of Object.values(rawResults as Record<string, unknown>)) {
    if (!steps || typeof steps !== 'object') continue
    for (const frame of Object.values(steps as Record<string, unknown>)) {
      const f = frame as { hcis?: Record<string, unknown>; timestamp?: unknown }
      if (typeof f?.timestamp === 'number' && f.hcis) frames.push({ ts: f.timestamp, hcis: f.hcis })
    }
  }
  if (frames.length < 2) return null
  frames.sort((a, b) => a.ts - b.ts)
  const t0 = frames[0].ts
  const bins = Math.floor((frames[frames.length - 1].ts - t0) / binMs) + 1
  const sums: Record<string, { s: number; c: number }[]> = {}
  const seen = new Set<string>()
  for (const k of keys) sums[k] = Array.from({ length: bins }, () => ({ s: 0, c: 0 }))
  for (const f of frames) {
    const b = Math.floor((f.ts - t0) / binMs)
    for (const k of keys) {
      const raw = f.hcis[k]
      if (typeof raw !== 'number' || !Number.isFinite(raw)) continue
      // Attention is 0 or 1 per frame: × 100 makes each bin the % of its
      // frames with attention, on the same 0..100 axis as the rest (it was
      // drawn flat at the bottom: DevLab pitfall attention-on-0-100-axis).
      const v = k === 'Attention' ? raw * 100 : raw
      sums[k][b].s += v
      sums[k][b].c++
      seen.add(k)
    }
  }
  const series: Record<string, number[]> = {}
  for (const k of keys) {
    if (!seen.has(k)) continue
    const vals: (number | null)[] = sums[k].map(({ s, c }) => (c ? s / c : null))
    // Interpolate gaps.
    for (let i = 0; i < vals.length; i++) {
      if (vals[i] !== null) continue
      let a = i - 1
      while (a >= 0 && vals[a] === null) a--
      let b = i + 1
      while (b < vals.length && vals[b] === null) b++
      const va = a >= 0 ? vals[a] : null
      const vb = b < vals.length ? vals[b] : null
      vals[i] = va !== null && vb !== null ? va + ((vb - va) * (i - a)) / (b - a) : (va ?? vb ?? 0)
    }
    const filled = vals as number[]
    // 3-bin moving average.
    series[k] = filled.map((_, i) => {
      let s = 0
      let c = 0
      for (let j = i - 1; j <= i + 1; j++) if (j >= 0 && j < filled.length) { s += filled[j]; c++ }
      return Math.max(0, Math.min(100, s / c))
    })
  }
  if (Object.keys(series).length === 0) return null
  return {
    t: Array.from({ length: bins }, (_, i) => (i * binMs) / 1000),
    series,
    durationS: (frames[frames.length - 1].ts - t0) / 1000,
  }
}
