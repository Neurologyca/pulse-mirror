import type { ProtocolCard } from './backendTypes'

export interface ProtocolGroup {
  key: string
  title: string
  protocols: ProtocolCard[]
}

export interface LevelInfo {
  family: string
  level: number
  title: string
  oneQuestion: boolean
}

// "Pressure L2 - Ethical Dilemmas - 1 Question" → family "Pressure", level 2,
// title "Ethical Dilemmas", oneQuestion true.
// "Speech Hiring - Level 2 - 1 Question" → family "Speech Hiring", level 2,
// no title (''), oneQuestion true.
const ONE_QUESTION = / - 1 Question$/i
const LEVEL_SHORT = /^(.+?) L(\d+) - (.+)$/i
const LEVEL_LONG = /^(.+?) - Level (\d+)(?: - (.+))?$/i

export function parseLevel(name: string): LevelInfo | null {
  const trimmed = name.trim()
  const oneQuestion = ONE_QUESTION.test(trimmed)
  const base = trimmed.replace(ONE_QUESTION, '')
  const short = LEVEL_SHORT.exec(base)
  if (short) return { family: short[1], level: Number(short[2]), title: short[3], oneQuestion }
  const long = LEVEL_LONG.exec(base)
  if (long) return { family: long[1], level: Number(long[2]), title: long[3] ?? '', oneQuestion }
  return null
}

export interface LevelFormats {
  family: string
  full: ProtocolCard[]
  oneQuestion: ProtocolCard[]
}

// A group whose protocols are all "<Family> L<n> - <Title>" (with or without
// "- 1 Question"), split by format and sorted by level. Null otherwise, and
// the group keeps its plain list of options.
// A protocol of the group without a level (Speech Hiring's "full battery",
// which runs every level in one session) is offered as the full format.
// Null with fewer than two levelled protocols or mixed families.
export function levelFormats(protocols: ProtocolCard[]): LevelFormats | null {
  const parsed = protocols.map((p) => ({ p, info: parseLevel(p.name) }))
  const levelled = parsed.filter((x) => x.info !== null)
  if (levelled.length < 2) return null
  const family = levelled[0].info!.family
  if (levelled.some((x) => x.info!.family !== family)) return null
  const byLevel = (a: (typeof parsed)[number], b: (typeof parsed)[number]) => a.info!.level - b.info!.level
  const unlevelled = parsed.filter((x) => x.info === null).map((x) => x.p)
  return {
    family,
    full: [...levelled.filter((x) => !x.info!.oneQuestion).sort(byLevel).map((x) => x.p), ...unlevelled],
    oneQuestion: levelled.filter((x) => x.info!.oneQuestion).sort(byLevel).map((x) => x.p),
  }
}

// Questions a protocol asks: one answer step per question ("hiring_answer",
// "pressure_response", "active_response_arc"...). 0 when the catalogue's step
// names do not say, and the caller shows nothing.
const ANSWER_STEP = /answer|response/i

export function questionCount(protocol: ProtocolCard | undefined): number {
  if (!protocol) return 0
  return protocol.positions.reduce((n, pos) => n + pos.steps.filter((s) => ANSWER_STEP.test(s)).length, 0)
}

/** Levels a group offers: "Pressure L1" and "Pressure L1 - 1 Question" count once. */
export function levelCount(protocols: ProtocolCard[]): number {
  const formats = levelFormats(protocols)
  if (!formats) return protocols.length
  const levels = [...formats.full, ...formats.oneQuestion].map((p) => parseLevel(p.name)?.level).filter((l) => l !== undefined)
  return new Set(levels).size
}

// Groups the Engine catalogue for the home cards: one card per protocol group,
// so a family such as the five Sport Speech difficulty levels shows as a single
// card with a level selector. Protocols without a group get a card each. Order
// follows the catalogue (Engine returns it by id), which keeps it stable.
export function groupProtocols(protocols: ProtocolCard[]): ProtocolGroup[] {
  const groups = new Map<string, ProtocolGroup>()
  for (const p of protocols) {
    const key = p.group?.pid ?? `protocol:${p.pid}`
    const title = p.group?.name ?? p.name
    const existing = groups.get(key)
    if (existing) existing.protocols.push(p)
    else groups.set(key, { key, title, protocols: [p] })
  }
  return [...groups.values()]
}
