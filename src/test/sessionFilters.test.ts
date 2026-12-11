import { describe, expect, it } from 'vitest'
import type { HistoryItem, ProtocolCard } from '../engine2/backendTypes'
import {
  EMPTY_FILTERS, NO_CONTEXT, contextOptions, filterSessions, hasActiveFilters, localDayKey,
} from '../engine2/sessionFilters'

function item(id: string, createdAt: string, contextId: string | null, pid = `p-${id}`, name = `Protocol ${id}`): HistoryItem {
  return {
    userProtocolId: id, protocolMechanicId: `pm-${id}`, protocol: { pid, name },
    contextId, createdAt, status: 'completed', sessionsCompleted: 1, totalSessions: 1,
  }
}

function card(pid: string, groupName: string | null, contextId: string | null): ProtocolCard {
  return {
    pid, name: `Protocol ${pid}`, objective: null, interpreted: true,
    group: groupName ? { pid: `g-${groupName}`, name: groupName, contextId } : null,
    positions: [],
  }
}

// Local noon, so the local day is the same whatever the test machine's time zone.
const at = (day: string) => new Date(`${day}T12:00:00`).toISOString()

const sessions = [
  item('a', at('2026-11-01'), 'ctx-hiring', 'p1'),
  item('b', at('2026-11-10'), 'ctx-wmh', 'p2'),
  item('c', at('2026-11-20'), null, 'p3', 'Measurement'),
]

describe('filterSessions', () => {
  it('returns everything with no filters', () => {
    expect(filterSessions(sessions, EMPTY_FILTERS)).toHaveLength(3)
  })

  it('keeps sessions inside an inclusive date range', () => {
    const ids = filterSessions(sessions, { ...EMPTY_FILTERS, from: '2026-11-01', to: '2026-11-10' }).map(s => s.userProtocolId)
    expect(ids).toEqual(['a', 'b'])
  })

  it('supports open-ended ranges', () => {
    expect(filterSessions(sessions, { ...EMPTY_FILTERS, from: '2026-11-11' }).map(s => s.userProtocolId)).toEqual(['c'])
    expect(filterSessions(sessions, { ...EMPTY_FILTERS, to: '2026-11-09' }).map(s => s.userProtocolId)).toEqual(['a'])
  })

  it('filters by context, including sessions without one', () => {
    expect(filterSessions(sessions, { ...EMPTY_FILTERS, context: 'ctx-wmh' }).map(s => s.userProtocolId)).toEqual(['b'])
    expect(filterSessions(sessions, { ...EMPTY_FILTERS, context: NO_CONTEXT }).map(s => s.userProtocolId)).toEqual(['c'])
  })

  it('combines date and context', () => {
    expect(filterSessions(sessions, { from: '2026-11-05', to: '', context: 'ctx-hiring' })).toEqual([])
  })
})

describe('contextOptions', () => {
  it('names contexts after catalogue groups, falls back to protocol name, puts "no context" last', () => {
    const catalogue = [card('p1', 'Speech Hiring', 'ctx-hiring')]
    expect(contextOptions(sessions, catalogue)).toEqual([
      { key: 'ctx-wmh', label: 'Protocol b' },
      { key: 'ctx-hiring', label: 'Speech Hiring' },
      { key: NO_CONTEXT, label: '' },
    ])
  })

  it('lists each context once, joining the groups that share it', () => {
    const shared = [item('x', at('2026-11-01'), 'ctx', 'p1'), item('y', at('2026-11-02'), 'ctx', 'p2'), item('z', at('2026-11-03'), 'ctx', 'p1')]
    const catalogue = [card('p1', 'Beta', 'ctx'), card('p2', 'Alpha', 'ctx')]
    expect(contextOptions(shared, catalogue)).toEqual([{ key: 'ctx', label: 'Alpha / Beta' }])
  })
})

describe('helpers', () => {
  it('localDayKey uses local time', () => {
    expect(localDayKey(at('2026-02-03'))).toBe('2026-02-03')
  })

  it('hasActiveFilters', () => {
    expect(hasActiveFilters(EMPTY_FILTERS)).toBe(false)
    expect(hasActiveFilters({ ...EMPTY_FILTERS, context: 'x' })).toBe(true)
  })
})
