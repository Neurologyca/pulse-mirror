import { describe, it, expect } from 'vitest'
import { groupProtocols } from '../../engine2/protocolGroups'
import type { ProtocolCard } from '../../engine2/backendTypes'

function protocol(pid: string, name: string, group: { pid: string; name: string } | null): ProtocolCard {
  return { pid, name, objective: null, interpreted: true, group: group && { ...group, contextId: null }, positions: [] }
}

describe('groupProtocols', () => {
  it('folds the protocols of one group into a single card, in catalogue order', () => {
    const sport = { pid: 'g-sport', name: 'Sport Speech' }
    const groups = groupProtocols([
      protocol('p1', 'Sport Speech - Dificultad media', sport),
      protocol('p2', 'Speech Hiring - full battery', { pid: 'g-hiring', name: 'Speech Hiring' }),
      protocol('p3', 'Sport Speech - Dificultad alta', sport),
    ])
    expect(groups.map((g) => [g.title, g.protocols.map((p) => p.pid)])).toEqual([
      ['Sport Speech', ['p1', 'p3']],
      ['Speech Hiring', ['p2']],
    ])
  })

  it('gives each protocol without a group its own card, titled by the protocol', () => {
    const groups = groupProtocols([protocol('m', 'Measurement', null), protocol('n', 'Other', null)])
    expect(groups.map((g) => g.title)).toEqual(['Measurement', 'Other'])
  })
})
