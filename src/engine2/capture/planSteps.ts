import type { PlanStep } from '@neurologyca/capture'

// Reads the plan of a position through the backend's Engine proxy (route
// "plan": GET /user-protocols/{up}/mechanics/{pm}) BEFORE the capture starts.
// The SDK reads the same plan inside captureProtocol, but the client has to
// know which steps to transcribe when it is created, i.e. earlier.
export async function fetchPlanSteps(userProtocolId: string, protocolMechanicId: string): Promise<PlanStep[]> {
  const res = await fetch(
    `/engine/user-protocols/${encodeURIComponent(userProtocolId)}/mechanics/${encodeURIComponent(protocolMechanicId)}`,
    { credentials: 'same-origin' },
  )
  if (!res.ok) throw new Error(`plan request failed: HTTP ${res.status}`)
  return parsePlanSteps(await res.json())
}

type RawStep = Partial<Record<keyof PlanStep, unknown>>

// Engine's step already has the PlanStep shape (delivery keeps its snake_case
// response_clock, as the SDK's type says). The step is copied whole (so fields
// such as expectsSpeech and presentationSeconds survive) and only absent fields
// are filled, so describeStep never reads undefined.
export function parsePlanSteps(body: unknown): PlanStep[] {
  const steps = (body as { mechanic?: { steps?: unknown } } | null)?.mechanic?.steps
  if (!Array.isArray(steps)) return []
  return (steps as RawStep[])
    .filter((s) => typeof s.order === 'number' && typeof s.type === 'string')
    .map((s) => ({
      ...(s as object),
      order: s.order as number,
      type: s.type as string,
      description: (s.description as string | null | undefined) ?? null,
      category: (s.category as string | null | undefined) ?? null,
      minTimeSeconds: (s.minTimeSeconds as number | null | undefined) ?? null,
      maxTimeSeconds: (s.maxTimeSeconds as number | null | undefined) ?? null,
      targetConstellationHciId: (s.targetConstellationHciId as string | null | undefined) ?? null,
      delivery: (s.delivery as PlanStep['delivery'] | undefined) ?? null,
      optional: (s.optional as boolean | null | undefined) ?? null,
      expectsSpeech: (s.expectsSpeech as PlanStep['expectsSpeech'] | undefined) ?? null,
      presentationSeconds: (s.presentationSeconds as number | null | undefined) ?? null,
      rounds: (s.rounds as number | null | undefined) ?? null,
      phases: Array.isArray(s.phases) ? (s.phases as PlanStep['phases']) : [],
      media: Array.isArray(s.media) ? (s.media as PlanStep['media']) : [],
    }))
    .sort((a, b) => a.order - b.order)
}
