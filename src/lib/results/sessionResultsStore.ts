// Port of session_results_store.dart
// Converts the flat frame map (from resultsNormalizer) into:
//  - buildTimeSeries()    → array of HciSample for the time graph
//  - buildCircumplexPoints() → array of {x, y} for the circumplex scatter

import type { NormalizedResults } from './resultsNormalizer'

// Default HCI keys for the time graph when `fromNormalized` is called
// without an explicit `allowedHcis` list. NOTE: the Engine only emits a
// subset of KPIs frame-by-frame (the primitive emotional ones); composite
// KPIs like Coherence, Cognitive_effort, Rejection, Frustration,
// Stress_intens are post-session aggregates (`agg_results`) and won't be
// plotable here even if they appear in this list. Verified against the
// real `/results/:id` payload of session 1922 (2026-05-11).
const EMOTIONAL_HCI_WHITELIST = new Set([
  'Attention', 'Sadness', 'Surprise', 'Anger', 'Disgust', 'Fear', 'Joy',
])

// HCI keys used for the circumplex plot — kept regardless of the
// `allowedHcis` filter so `buildCircumplexPoints` / `meanHcis` keep
// working in every mode.
const CIRCUMPLEX_HCI_KEYS = new Set(['Dvalence', 'intensity', 'Arousal', 'Valence'])

// ─── Types ────────────────────────────────────────────────────────────────────

export interface HciSample {
  t: number                     // timestamp in ms
  values: Record<string, number> // { Attention: 12.5, Joy: 8.0, ... }
}

export interface CircumplexPoint {
  x: number   // 0..100 (left = negative valence, right = positive valence)
  y: number   // 0..100 (bottom = low arousal, top = high arousal)
}

// Internal point built from a single frame
interface CapturePoint {
  t: number
  hcis: Record<string, number>
}

// ─── SessionResultsStore ─────────────────────────────────────────────────────

export class SessionResultsStore {
  private readonly points: CapturePoint[]
  readonly metrics: string[]   // sorted list of HCI names that have non-zero data

  private constructor(points: CapturePoint[], metrics: string[]) {
    this.points  = points
    this.metrics = metrics
  }

  // Build from the flat frame map produced by normalizeRawResults().
  // `allowedHcis` overrides the default emotional whitelist when the
  // caller wants the time graph to focus on a specific KPI set
  // (typically the priority HCIs from `ps_quad.dimensions[]`). Keys
  // must be PascalCase Engine names — use `engineKeyForHci()` from
  // analyzeMetadata to translate PS snake_case ids. Circumplex keys
  // (Dvalence, intensity) are always retained so the circumplex plot
  // keeps working regardless of this filter.
  static fromNormalized(
    framesByImageId: NormalizedResults,
    allowedHcis?: readonly string[],
  ): SessionResultsStore {
    if (Object.keys(framesByImageId).length === 0) {
      return new SessionResultsStore([], [])
    }

    const whitelist = (allowedHcis && allowedHcis.length > 0)
      ? new Set(allowedHcis)
      : EMOTIONAL_HCI_WHITELIST

    const points: CapturePoint[]        = []
    const allMetrics   = new Set<string>()

    for (const frame of Object.values(framesByImageId)) {
      // Resolve where metrics live: node.hcis (new format) or the frame itself (legacy)
      const metricsMap: Record<string, unknown> = { ...frame }
      delete metricsMap['timestamp']
      delete metricsMap['stepId']
      delete metricsMap['imageId']
      delete metricsMap['stepTypeName']

      const tDyn = frame['timestamp']
      if (typeof tDyn !== 'number') continue
      const t = tDyn

      const hcis: Record<string, number> = {}

      for (const [k, v] of Object.entries(metricsMap)) {
        // Only accept whitelisted HCIs and circumplex keys
        if (!whitelist.has(k) && !CIRCUMPLEX_HCI_KEYS.has(k)) continue

        const val = toDouble(v)
        if (val == null) continue

        hcis[k] = val

        if (whitelist.has(k)) {
          allMetrics.add(k)
        }
      }

      if (Object.keys(hcis).length === 0) continue
      points.push({ t, hcis })
    }

    if (points.length === 0) return new SessionResultsStore([], [])

    // Sort by timestamp ascending
    points.sort((a, b) => a.t - b.t)

    const metrics = [...allMetrics].sort()

    return new SessionResultsStore(points, metrics)
  }

  get hasData(): boolean { return this.points.length > 0 }
  get startMs(): number  { return this.points.length === 0 ? 0 : this.points[0].t }
  get endMs(): number    { return this.points.length === 0 ? 0 : this.points[this.points.length - 1].t }
  get spanMs(): number   { return this.points.length < 2 ? 0 : this.endMs - this.startMs }

  // Mean HCI values across all frames
  get meanHcis(): Record<string, number> {
    if (this.points.length === 0) return {}
    const acc: Record<string, number> = {}
    for (const p of this.points) {
      for (const [k, v] of Object.entries(p.hcis)) {
        acc[k] = (acc[k] ?? 0) + v
      }
    }
    const count = this.points.length
    return Object.fromEntries(Object.entries(acc).map(([k, v]) => [k, v / count]))
  }

  // Returns HciSample[] — each entry is { t, values } where values contains all metrics
  // smoothing=1 means no smoothing (raw values), smoothing<1 applies exponential smoothing
  buildTimeSeries(options?: { startMs?: number; endMs?: number; smoothing?: number }): HciSample[] {
    if (this.points.length === 0 || this.metrics.length === 0) return []

    const smoothing    = options?.smoothing ?? 1.0
    const effectStart  = options?.startMs ?? 0
    const effectEnd    = options?.endMs ?? this.endMs

    const filtered = this.points.filter(p => p.t >= effectStart && p.t <= effectEnd)
    if (filtered.length === 0) return []

    const last: Record<string, number> = {}
    for (const m of this.metrics) last[m] = 0

    return filtered.map(p => {
      const values: Record<string, number> = {}
      for (const m of this.metrics) {
        const raw  = p.hcis[m] ?? 0
        const prev = last[m]!
        const smooth = prev + (raw - prev) * smoothing
        last[m] = smooth
        values[m] = Math.max(-100, Math.min(100, smooth))
      }
      return { t: p.t, values }
    })
  }

  // Returns {x, y} points for the circumplex scatter
  // x = (valenceKey + 100) / 2  →  maps -100..100 to 0..100
  // y = arousalKey              →  0..100
  // preferValenceArousal=true (Engine 2.0 results): tries Valence/Arousal first, falls back per-point to Dvalence/intensity
  buildCircumplexPoints(options?: { startMs?: number; endMs?: number; preferValenceArousal?: boolean }): CircumplexPoint[] {
    if (this.points.length === 0) return []

    const effectStart = options?.startMs ?? 0
    const effectEnd   = options?.endMs ?? this.endMs
    const preferVA    = options?.preferValenceArousal ?? false

    const result: CircumplexPoint[] = []
    let countVA = 0
    let countFallback = 0

    for (const p of this.points) {
      if (p.t < effectStart || p.t > effectEnd) continue

      let dVal: number | undefined
      let arousal: number | undefined

      if (preferVA && p.hcis['Valence'] != null && p.hcis['Arousal'] != null) {
        dVal    = p.hcis['Valence']
        arousal = p.hcis['Arousal']
        countVA++
      } else {
        dVal    = p.hcis['Dvalence']
        arousal = p.hcis['intensity']
        countFallback++
      }

      if (dVal == null || arousal == null) continue

      result.push({
        x: (Math.max(-100, Math.min(100, dVal)) + 100) / 2,
        y: Math.max(0, Math.min(100, arousal)),
      })
    }

    console.log('[Circumplex] points drawn:', result.length,
      preferVA
        ? `| Valence/Arousal: ${countVA} | fallback Dvalence/intensity: ${countFallback}`
        : `| Dvalence/intensity: ${countFallback}`)

    return result
  }
}

function toDouble(v: unknown): number | null {
  if (typeof v === 'number') return v
  if (typeof v === 'string') {
    const parsed = parseFloat(v)
    return isNaN(parsed) ? null : parsed
  }
  return null
}
