import type { HistoryItem, ProtocolCard } from './backendTypes'

// Key used for sessions whose protocol has no interpretation context (e.g. Measurement).
export const NO_CONTEXT = '__none__'

export interface SessionFilters {
  // Local calendar days as "YYYY-MM-DD" (the value of an <input type="date">); '' means open.
  from: string
  to: string
  // A contextId, NO_CONTEXT, or '' for every context.
  context: string
}

export const EMPTY_FILTERS: SessionFilters = { from: '', to: '', context: '' }

export interface ContextOption {
  key: string
  // Names of the protocol groups behind this context; empty for NO_CONTEXT
  // (the caller supplies the translated label).
  label: string
}

function contextKey(item: HistoryItem): string {
  return item.contextId ?? NO_CONTEXT
}

// "YYYY-MM-DD" of the session in the viewer's local time, so the date shown
// in the row and the one compared by the filter are the same day.
export function localDayKey(iso: string): string {
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function filterSessions(items: HistoryItem[], filters: SessionFilters): HistoryItem[] {
  return items.filter((item) => {
    const day = localDayKey(item.createdAt)
    if (filters.from && day < filters.from) return false
    if (filters.to && day > filters.to) return false
    if (filters.context && contextKey(item) !== filters.context) return false
    return true
  })
}

// One option per context present in the history. contextId is an opaque
// taxonomy id, so each option is named after the protocol groups (from the
// catalogue) of the sessions that use it, falling back to the protocol name
// when the catalogue is unavailable or no longer lists the protocol.
export function contextOptions(items: HistoryItem[], catalogue: ProtocolCard[]): ContextOption[] {
  const groupByPid = new Map(catalogue.map((p) => [p.pid, p.group?.name ?? p.name]))
  const names = new Map<string, Set<string>>()
  for (const item of items) {
    const key = contextKey(item)
    const name = groupByPid.get(item.protocol.pid) ?? item.protocol.name
    if (!names.has(key)) names.set(key, new Set())
    names.get(key)!.add(name)
  }
  return [...names.entries()]
    .map(([key, set]) => ({ key, label: key === NO_CONTEXT ? '' : [...set].sort().join(' / ') }))
    .sort((a, b) => {
      if (a.key === NO_CONTEXT) return 1
      if (b.key === NO_CONTEXT) return -1
      return a.label.localeCompare(b.label)
    })
}

export function hasActiveFilters(filters: SessionFilters): boolean {
  return !!(filters.from || filters.to || filters.context)
}
