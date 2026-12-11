import { describe, expect, it } from 'vitest'
import { levelCount, levelFormats, parseLevel, questionCount } from '../engine2/protocolGroups'
import type { ProtocolCard } from '../engine2/backendTypes'

const card = (pid: string, name: string) => ({ pid, name }) as ProtocolCard

describe('parseLevel', () => {
  it('reads family, level, title and the 1 Question variant', () => {
    expect(parseLevel('Pressure L2 - Ethical Dilemmas - 1 Question')).toEqual({
      family: 'Pressure',
      level: 2,
      title: 'Ethical Dilemmas',
      oneQuestion: true,
    })
    expect(parseLevel('Authenticity L5 - Radical Transparency')).toEqual({
      family: 'Authenticity',
      level: 5,
      title: 'Radical Transparency',
      oneQuestion: false,
    })
  })

  it('reads the "<Family> - Level <n>" style, without a title (Speech Hiring)', () => {
    expect(parseLevel('Speech Hiring - Level 3 - 1 Question')).toEqual({
      family: 'Speech Hiring',
      level: 3,
      title: '',
      oneQuestion: true,
    })
    expect(parseLevel('Speech Hiring - full battery')).toBeNull()
  })

  it('ignores names without a level', () => {
    expect(parseLevel('Sport Speech - Dificultad media')).toBeNull()
    expect(parseLevel('WMH On-Demand check-in')).toBeNull()
  })
})

describe('levelFormats', () => {
  const pressure = [
    card('q2', 'Pressure L2 - Ethical Dilemmas - 1 Question'),
    card('f1', 'Pressure L1 - Accountability'),
    card('f2', 'Pressure L2 - Ethical Dilemmas'),
    card('q1', 'Pressure L1 - Accountability - 1 Question'),
  ]

  it('splits by format and sorts by level', () => {
    const formats = levelFormats(pressure)
    expect(formats?.family).toBe('Pressure')
    expect(formats?.full.map((p) => p.pid)).toEqual(['f1', 'f2'])
    expect(formats?.oneQuestion.map((p) => p.pid)).toEqual(['q1', 'q2'])
    expect(levelCount(pressure)).toBe(2)
  })

  it('offers Speech Hiring levels as 1 Question and its full battery (no level) as the full format', () => {
    const hiring = [
      card('full', 'Speech Hiring - full battery'),
      card('h2', 'Speech Hiring - Level 2 - 1 Question'),
      card('h1', 'Speech Hiring - Level 1 - 1 Question'),
      card('h3', 'Speech Hiring - Level 3 - 1 Question'),
    ]
    const formats = levelFormats(hiring)
    expect(formats?.family).toBe('Speech Hiring')
    expect(formats?.oneQuestion.map((p) => p.pid)).toEqual(['h1', 'h2', 'h3'])
    expect(formats?.full.map((p) => p.pid)).toEqual(['full'])
    expect(levelCount(hiring)).toBe(3)
  })

  it('needs at least two levels to show the level picker', () => {
    expect(levelFormats([card('full', 'Speech Hiring - full battery'), card('h1', 'Speech Hiring - Level 1 - 1 Question')])).toBeNull()
  })

  it('keeps the plain list when a protocol has no level', () => {
    const wmh = [card('a', 'WMH Morning check-in'), card('b', 'WMH Night check-in')]
    expect(levelFormats(wmh)).toBeNull()
    expect(levelCount(wmh)).toBe(2)
  })
})

describe('questionCount', () => {
  it('counts one question per answer or response step across positions', () => {
    const full = {
      pid: 'h',
      name: 'Speech Hiring - full battery',
      positions: [
        { order: 1, mechanicName: 'BATTERY', steps: ['hiring_question_l1', 'hiring_answer', 'hiring_question_l2', 'hiring_answer'] },
        { order: 2, mechanicName: 'PRESSURE', steps: ['pressure_question_l1_q1', 'pressure_response'] },
      ],
    } as ProtocolCard
    expect(questionCount(full)).toBe(3)
  })

  it('is 0 when no step name says it is an answer, or there is no protocol', () => {
    expect(questionCount({ pid: 'x', name: 'x', positions: [{ order: 1, mechanicName: 'M', steps: ['baseline'] }] } as ProtocolCard)).toBe(0)
    expect(questionCount(undefined)).toBe(0)
  })
})
