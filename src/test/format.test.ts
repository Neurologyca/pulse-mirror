import { describe, it, expect } from 'vitest'
import { formatSessionDate, formatSessionTime } from '../lib/format'

describe('formatSessionDate', () => {
  it('formats dd/mm/yyyy for a given locale', () => {
    const d = new Date('2026-06-17T08:05:00Z')
    expect(formatSessionDate(d, 'es-ES')).toMatch(/17\/06\/2026/)
  })
})

describe('formatSessionTime', () => {
  it('formats hh:mm for a given locale', () => {
    const d = new Date('2026-06-17T08:05:00Z')
    expect(formatSessionTime(d, 'es-ES')).toMatch(/\d{2}:\d{2}/)
  })
})
