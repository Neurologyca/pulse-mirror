// Shapes returned by the backend (backend/src). Kept by hand in sync with
// the backend: AuthController, ProtocolsService.

export type PulseLanguage = 'en' | 'es'

export interface PulseUser {
  id: string
  email: string
  displayName: string
  language: PulseLanguage
  /** Engine externalId; null until the person first enrols. */
  engineUserId: string | null
}

export interface ProtocolCard {
  pid: string
  name: string
  objective: string | null
  // false for Measurement (measured, never interpreted); null when Engine's
  // catalogue does not say.
  interpreted: boolean | null
  group: { pid: string; name: string; contextId: string | null } | null
  positions: { order: number; mechanicName: string; steps: string[] }[]
}

export interface TenantConfigShape {
  engineBaseUrl: string
  taxonomy: {
    contextId: string
    hciId?: string
    situationId?: string
    subcontextByMechanic?: Record<string, string>
    subcontextId?: string
  }
  batchMs?: number
  fps?: number
  transcribe?: unknown
  transcribeSteps?: unknown
}

export interface EnrolResponse {
  userProtocolId: string
  protocolMechanicId: string
  mechanicName: string | null
  protocol: { pid: string; name: string }
  // false for Measurement: capture with triggerAnalysis: false and never call analyze().
  interpreted: boolean
  tenant: TenantConfigShape
  pending: { field: string; why: string; candidates?: string[] }[]
}

export interface HistoryItem {
  userProtocolId: string
  protocolMechanicId: string
  protocol: { pid: string; name: string }
  // The protocol's interpretation context (e.g. "wellness"); null when unknown.
  contextId: string | null
  createdAt: string
  status: string | null
  sessionsCompleted: number | null
  totalSessions: number | null
}
