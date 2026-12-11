import { createProtocolClient, type ProtocolClientHandle } from '@neurologyca/capture'

let client: ProtocolClientHandle | null = null

// A read-only SDK client for past captures (results, interpretation, baseline
// info) through the backend's /engine proxy. Those calls send no taxonomy (it
// was set when capturing), but the client needs a contextId to be built.
export function getReadClient(): ProtocolClientHandle {
  client ??= createProtocolClient({
    baseUrl: '/engine',
    taxonomy: { contextId: 'pulse-read' },
    onWarning: (w) => console.warn('[engine read]', w.code, w.message),
  })
  return client
}

/** History rows and chat chips identify a capture by its pair, joined. */
export function pairKey(userProtocolId: string, protocolMechanicId: string): string {
  return `${userProtocolId}|${protocolMechanicId}`
}

export function splitPairKey(key: string): { userProtocolId: string; protocolMechanicId: string } | null {
  const [userProtocolId, protocolMechanicId, extra] = key.split('|')
  return userProtocolId && protocolMechanicId && extra === undefined ? { userProtocolId, protocolMechanicId } : null
}
