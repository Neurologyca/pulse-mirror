import type { ReactNode } from 'react'

// Minimal Markdown for Engine interpretation texts: bullet and numbered
// lists, paragraphs, headings (rendered as bold lines), **bold**, *italic*
// and `code`. Builds React nodes (no innerHTML), so it is safe for text
// coming from the Engine. Anything else is shown as plain text.

const BULLET = /^\s*[-*•]\s+(.*)$/
const NUMBERED = /^\s*\d+[.)]\s+(.*)$/
const HEADING = /^\s*#{1,6}\s+(.*)$/
const INLINE = /(\*\*[^*]+\*\*|__[^_]+__|`[^`]+`|\*[^*\s][^*]*\*)/g

export function renderInline(text: string, strongClassName = 'font-semibold text-pulse-black'): ReactNode[] {
  const out: ReactNode[] = []
  let last = 0
  let i = 0
  for (const m of text.matchAll(INLINE)) {
    const start = m.index ?? 0
    if (start > last) out.push(text.slice(last, start))
    const tok = m[0]
    if (tok.startsWith('**') || tok.startsWith('__')) out.push(<strong key={i++} className={strongClassName}>{tok.slice(2, -2)}</strong>)
    else if (tok.startsWith('`')) out.push(<code key={i++} className="rounded bg-pulse-bg2 px-1">{tok.slice(1, -1)}</code>)
    else out.push(<em key={i++}>{tok.slice(1, -1)}</em>)
    last = start + tok.length
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

type Block = { kind: 'p'; text: string } | { kind: 'h'; text: string } | { kind: 'ul'; items: string[] } | { kind: 'ol'; items: string[] }

function parse(text: string): Block[] {
  const blocks: Block[] = []
  let para: string[] = []
  const flush = () => {
    if (para.length) blocks.push({ kind: 'p', text: para.join(' ') })
    para = []
  }
  for (const line of text.replace(/\r\n/g, '\n').split('\n')) {
    const b = BULLET.exec(line)
    const n = b ? null : NUMBERED.exec(line)
    const h = b || n ? null : HEADING.exec(line)
    if (b || n) {
      flush()
      const kind = b ? 'ul' : 'ol'
      const prev = blocks[blocks.length - 1]
      const item = (b ?? n)![1].trim()
      if (prev && prev.kind === kind) prev.items.push(item)
      else blocks.push({ kind, items: [item] })
    } else if (h) {
      flush()
      blocks.push({ kind: 'h', text: h[1].trim() })
    } else if (line.trim() === '') {
      flush()
    } else {
      para.push(line.trim())
    }
  }
  flush()
  return blocks
}

export default function RichText({ text, className = '' }: { text: string; className?: string }) {
  const blocks = parse(text)
  return (
    <div className={`flex flex-col gap-2 ${className}`}>
      {blocks.map((b, i) => {
        if (b.kind === 'ul' || b.kind === 'ol') {
          const List = b.kind
          return (
            <List key={i} className={`flex flex-col gap-1.5 pl-5 ${b.kind === 'ul' ? 'list-disc' : 'list-decimal'} marker:text-pulse-grey`}>
              {b.items.map((item, j) => (
                <li key={j} className="pl-0.5">
                  {renderInline(item)}
                </li>
              ))}
            </List>
          )
        }
        if (b.kind === 'h') return <p key={i} className="font-semibold text-pulse-black">{renderInline(b.text)}</p>
        return <p key={i}>{renderInline(b.text)}</p>
      })}
    </div>
  )
}
