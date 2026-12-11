// Port of results_normalizer.dart
// Flattens the nested raw_results map from the backend into a flat map keyed by imageId

// Input shape from the backend:
// {
//   stepId1: {
//     stepTypeName: "baseline",
//     imageId1: { hcis: { Stress: 12.5, ... }, timestamp: 200 },
//     imageId2: { hcis: { ... }, timestamp: 400 },
//   },
//   stepId2: { ... }
// }
//
// Output shape (flat map keyed by imageId):
// {
//   imageId1: { Stress: 12.5, timestamp: 200, stepId: "stepId1", imageId: "imageId1", stepTypeName: "baseline" },
//   imageId2: { ... }
// }

export type NormalizedFrame = Record<string, unknown> & {
  timestamp: number
  stepId: string
  imageId: string
  stepTypeName?: string
}

export type NormalizedResults = Record<string, NormalizedFrame>

export function normalizeRawResults(rawResults: Record<string, unknown>): NormalizedResults {
  const out: NormalizedResults = {}

  for (const [stepId, stepVal] of Object.entries(rawResults)) {
    if (typeof stepVal !== 'object' || stepVal === null) continue

    const stepObj = stepVal as Record<string, unknown>
    const stepTypeName = stepObj['stepTypeName'] != null
      ? String(stepObj['stepTypeName'])
      : undefined

    for (const [imageId, frameVal] of Object.entries(stepObj)) {
      if (imageId === 'stepTypeName') continue
      if (typeof frameVal !== 'object' || frameVal === null) continue

      const node = frameVal as Record<string, unknown>

      // Prefer node["hcis"] when available — newer backend format
      const metrics: Record<string, unknown> =
        (typeof node['hcis'] === 'object' && node['hcis'] !== null)
          ? { ...(node['hcis'] as Record<string, unknown>) }
          : (() => {
              const copy = { ...node }
              delete copy['timestamp']
              delete copy['hcis']
              return copy
            })()

      const tsDyn = node['timestamp']
      const tsNum = typeof tsDyn === 'number' ? tsDyn
                  : typeof tsDyn === 'string' ? parseFloat(tsDyn)
                  : NaN
      if (isNaN(tsNum)) continue

      out[imageId] = {
        ...metrics,
        timestamp: Math.floor(tsNum),
        stepId,
        imageId,
        ...(stepTypeName != null ? { stepTypeName } : {}),
      }
    }
  }

  return out
}


/**
 * Pull frame-by-frame KPIs from `agg_results[step].hictorical_hcis` (sic
 * — the Engine field is misspelled and we must honour it).
 *
 * Shape of input (verified against Engine prod /results/1922, 2026-05-11):
 *   {
 *     stepId: {
 *       mean: { … },
 *       stepType: "Video" | "Answer" | …,
 *       hictorical_hcis: {
 *         imageId: { hcis: { Coherence: 80, …73 KPIs }, timestamp: 178848… },
 *         …
 *       }
 *     }
 *   }
 *
 * Output is the same flat `NormalizedResults` shape that
 * `normalizeRawResults` produces, so `SessionResultsStore.fromNormalized`
 * consumes both equally. This is the only path that exposes the 18
 * compound HCI Library KPIs (Coherence, Cognitive_effort, Rejection,
 * Frustration, Stress_intens, …) per frame — `raw_results.hcis` only
 * carries the 56 primitive emotional / facial metrics.
 */
export function normalizeHistoricalHcis(
  aggResults: Record<string, unknown>,
): NormalizedResults {
  const out: NormalizedResults = {}

  for (const [stepId, stepVal] of Object.entries(aggResults)) {
    if (typeof stepVal !== 'object' || stepVal === null) continue
    const stepObj = stepVal as Record<string, unknown>

    const hist = stepObj['hictorical_hcis']
    if (typeof hist !== 'object' || hist === null) continue

    const stepTypeName = typeof stepObj['stepType'] === 'string'
      ? (stepObj['stepType'] as string)
      : undefined

    for (const [imageId, frameVal] of Object.entries(hist as Record<string, unknown>)) {
      if (typeof frameVal !== 'object' || frameVal === null) continue
      const node = frameVal as Record<string, unknown>

      const hcisObj = node['hcis']
      const metrics: Record<string, unknown> = (typeof hcisObj === 'object' && hcisObj !== null)
        ? { ...(hcisObj as Record<string, unknown>) }
        : {}

      const tsDyn = node['timestamp']
      const tsNum = typeof tsDyn === 'number' ? tsDyn
                  : typeof tsDyn === 'string' ? parseFloat(tsDyn)
                  : NaN
      if (isNaN(tsNum)) continue

      out[imageId] = {
        ...metrics,
        timestamp: Math.floor(tsNum),
        stepId,
        imageId,
        ...(stepTypeName != null ? { stepTypeName } : {}),
      }
    }
  }

  return out
}


export function extractAggMeans(aggResults: Record<string, unknown>): Record<string, Record<string, number>> {
    const out: Record<string, Record<string, number>> = {}
                                                                                                                                                                                                         
    for (const [stepKey, value] of Object.entries(aggResults)) {
      if (typeof value !== 'object' || value === null) continue
      const v    = value as Record<string, unknown>
      const mean = v['mean']
      if (typeof mean !== 'object' || mean === null) continue

      const result: Record<string, number> = {}
      for (const [k, val] of Object.entries(mean as Record<string, unknown>)) {
        const num = toNumber(val)
        if (num != null) result[k] = num
      }
      if (Object.keys(result).length > 0) out[stepKey] = result
    }

    return out
  }

function toNumber(v: unknown): number | null {
  if (typeof v === 'number') return v
  if (typeof v === 'string') {
    const parsed = parseFloat(v)
    return isNaN(parsed) ? null : parsed
  }
  return null
}
