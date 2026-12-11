import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { parseLevel } from '../protocolGroups'

interface LevelItem {
  pid: string
  name: string
}

interface Props {
  items: LevelItem[]
  selectedPid: string
  onChange: (pid: string) => void
  labelledBy: string
}

const SLOT_HEIGHT = 52
// The selected slot plus most of each neighbour above and below.
const VIEWPORT_HEIGHT = Math.round(SLOT_HEIGHT * 2.6)
const CENTER_TOP = (VIEWPORT_HEIGHT - SLOT_HEIGHT) / 2
const WHEEL_COOLDOWN_MS = 320
// Same ease as modal entry in the style guide: quick start, long soft landing.
const EASE_OUT = 'cubic-bezier(0.22, 1, 0.36, 1)'
const STEP_MS = 380
const LANDING_MS = 620

interface Motion {
  ms: number
  easing: string
}
const STEP_MOTION: Motion = { ms: STEP_MS, easing: EASE_OUT }
const SWIPE_THRESHOLD_PX = 30

// Signed shortest distance from the selected index on a ring of n items.
function ringOffset(index: number, selected: number, n: number): number {
  const d = (((index - selected) % n) + n) % n
  return d > n / 2 ? d - n : d
}

function prefersReducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false
}

// Vertical, cyclic level picker: the selected level sits in the middle with its
// neighbours faded above and below. Rotates with the arrow buttons, the mouse
// wheel, a swipe or the keyboard; "Random" spins it like a roulette.
export default function LevelCarousel({ items, selectedPid, onChange, labelledBy }: Props) {
  const { t } = useTranslation()
  const n = items.length
  const selectedIndex = Math.max(0, items.findIndex((p) => p.pid === selectedPid))
  const [spinning, setSpinning] = useState(false)
  const [motion, setMotion] = useState<Motion>(STEP_MOTION)
  const [announcement, setAnnouncement] = useState('')
  const viewportRef = useRef<HTMLDivElement>(null)
  const spinTimer = useRef<number | undefined>(undefined)
  const lastWheel = useRef(0)
  const touchStartY = useRef<number | null>(null)
  // Offsets from the previous render: an item that wraps around the ring jumps
  // more than one slot and must move without a visible transition.
  const prevOffsets = useRef(new Map<string, number>())

  const offsets = items.map((p, i) => ({ pid: p.pid, offset: ringOffset(i, selectedIndex, n) }))
  useEffect(() => {
    prevOffsets.current = new Map(offsets.map((o) => [o.pid, o.offset]))
  })

  useEffect(() => () => window.clearTimeout(spinTimer.current), [])

  function step(direction: 1 | -1) {
    if (spinning || n < 2) return
    setMotion(STEP_MOTION)
    onChange(items[(selectedIndex + direction + n) % n].pid)
  }

  // Native listener: React registers wheel as passive, so it cannot stop the
  // modal from scrolling while the carousel rotates.
  const stepRef = useRef(step)
  stepRef.current = step
  useEffect(() => {
    const el = viewportRef.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      if (Math.abs(e.deltaY) < 4) return
      const now = Date.now()
      if (now - lastWheel.current < WHEEL_COOLDOWN_MS) return
      lastWheel.current = now
      stepRef.current(e.deltaY > 0 ? 1 : -1)
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [])

  function labelFor(item: LevelItem): string {
    const info = parseLevel(item.name)
    if (!info) return item.name
    const level = t('engine2.levelN', { level: info.level })
    // Levels without a title (Speech Hiring's "Level N") read as the level alone.
    return info.title ? `${level}, ${info.title}` : level
  }

  function spin() {
    if (spinning || n < 2) return
    // Never lands on the level already selected.
    const target = (selectedIndex + 1 + Math.floor(Math.random() * (n - 1))) % n
    if (prefersReducedMotion()) {
      onChange(items[target].pid)
      setAnnouncement(t('engine2.randomLevelPicked', { level: labelFor(items[target]) }))
      return
    }
    // Two full laps, then on to the target, slowing down like a roulette.
    const total = 2 * n + ((target - selectedIndex + n) % n)
    const start = selectedIndex
    // Each tick's transition lasts exactly until the next tick, with linear
    // easing, so the ring moves continuously instead of in jumps; the gap grows
    // smoothly and the last slot lands with a long ease-out.
    const gapAfter = (k: number) => 55 + 400 * (k / total) ** 2.2
    let done = 0
    setSpinning(true)
    setAnnouncement('')
    const tick = () => {
      done += 1
      const last = done >= total
      setMotion(last ? { ms: LANDING_MS, easing: EASE_OUT } : { ms: gapAfter(done - 1), easing: 'linear' })
      onChange(items[(start + done) % n].pid)
      if (last) {
        spinTimer.current = window.setTimeout(() => {
          setSpinning(false)
          setMotion(STEP_MOTION)
          setAnnouncement(t('engine2.randomLevelPicked', { level: labelFor(items[target]) }))
        }, LANDING_MS)
        return
      }
      spinTimer.current = window.setTimeout(tick, gapAfter(done))
    }
    tick()
  }

  const arrowClass =
    'w-8 h-8 rounded-full border border-pulse-divider text-pulse-dark-grey flex items-center justify-center hover:border-pulse-primary hover:text-pulse-primary transition-colors disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pulse-primary'
  const activeId = `level-option-${items[selectedIndex]?.pid}`

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="flex w-full items-center gap-2">
      <div
        ref={viewportRef}
        role="listbox"
        tabIndex={0}
        aria-labelledby={labelledBy}
        aria-activedescendant={activeId}
        aria-busy={spinning}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault()
            step(1)
          } else if (e.key === 'ArrowUp') {
            e.preventDefault()
            step(-1)
          }
        }}
        onTouchStart={(e) => {
          touchStartY.current = e.touches[0]?.clientY ?? null
        }}
        onTouchEnd={(e) => {
          const startY = touchStartY.current
          touchStartY.current = null
          const endY = e.changedTouches[0]?.clientY
          if (startY === null || endY === undefined) return
          const dy = startY - endY
          if (Math.abs(dy) >= SWIPE_THRESHOLD_PX) step(dy > 0 ? 1 : -1)
        }}
        className="relative flex-1 overflow-hidden rounded-xl touch-none select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pulse-primary"
        style={{
          height: VIEWPORT_HEIGHT,
          maskImage: 'linear-gradient(to bottom, transparent, black 12%, black 88%, transparent)',
          WebkitMaskImage: 'linear-gradient(to bottom, transparent, black 12%, black 88%, transparent)',
        }}
      >
        {items.map((p, i) => {
          const { offset } = offsets[i]
          const prev = prevOffsets.current.get(p.pid)
          const wrapped = prev !== undefined && Math.abs(prev - offset) > 1
          const visible = Math.abs(offset) <= 1
          const selected = offset === 0
          const info = parseLevel(p.name)
          const level = info?.level ?? 0
          return (
            <div
              key={p.pid}
              id={`level-option-${p.pid}`}
              role="option"
              aria-selected={selected}
              aria-hidden={!visible || undefined}
              onClick={() => {
                if (!spinning && !selected) onChange(p.pid)
              }}
              className={`absolute inset-x-0 px-1 flex items-center transition-[transform,opacity] motion-reduce:transition-none ${visible ? '' : 'pointer-events-none'} ${selected ? 'cursor-default' : 'cursor-pointer'}`}
              style={{
                top: CENTER_TOP,
                height: SLOT_HEIGHT,
                transform: `translateY(${offset * SLOT_HEIGHT}px) scale(${selected ? 1 : 0.9})`,
                opacity: visible ? (selected ? 1 : 0.5) : 0,
                transitionDuration: wrapped ? '0ms' : `${Math.round(motion.ms)}ms`,
                transitionTimingFunction: motion.easing,
              }}
            >
              <div
                className={`flex w-full items-center gap-3 px-3 py-1.5 rounded-xl border-2 transition-colors duration-300 ${
                  selected ? 'border-pulse-primary bg-pulse-primary/5' : 'border-transparent'
                }`}
              >
                <span className="flex min-w-0 flex-1 flex-col items-center text-center">
                  {info?.title ? (
                    <>
                      <span className="text-[10px] leading-tight font-semibold uppercase tracking-wide text-pulse-grey">{t('engine2.levelN', { level })}</span>
                      <span className="text-sm leading-tight font-medium text-pulse-black truncate">{info.title}</span>
                    </>
                  ) : (
                    // Levels without a title (Speech Hiring): the level itself is the label.
                    <span className="text-sm leading-tight font-medium text-pulse-black truncate">
                      {info ? t('engine2.levelN', { level }) : p.name}
                    </span>
                  )}
                </span>
                {/* Difficulty at a glance: one bar per level, filled up to this one. Hidden on request. */}
                <span className="hidden items-end gap-0.5" aria-hidden="true">
                  {Array.from({ length: n }, (_, b) => (
                    <span
                      key={b}
                      className={`w-1.5 rounded-sm ${b < level ? 'bg-pulse-primary' : 'bg-pulse-divider'}`}
                      style={{ height: `${8 + b * 4}px` }}
                    />
                  ))}
                </span>
              </div>
            </div>
          )
        })}
      </div>

      <div className="flex flex-col gap-1">
        <button type="button" onClick={() => step(-1)} disabled={spinning || n < 2} aria-label={t('engine2.previousLevel')} className={arrowClass}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M6 15l6-6 6 6" />
          </svg>
        </button>
        <button type="button" onClick={() => step(1)} disabled={spinning || n < 2} aria-label={t('engine2.nextLevel')} className={arrowClass}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M6 9l6 6 6-6" />
          </svg>
        </button>
      </div>
      </div>

      <button
        type="button"
        onClick={spin}
        disabled={spinning || n < 2}
        className="rounded-full px-3 py-1 text-xs font-semibold border border-pulse-primary text-pulse-primary hover:bg-pulse-primary/5 transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pulse-primary"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M16 3h5v5" />
          <path d="M4 20L21 3" />
          <path d="M21 16v5h-5" />
          <path d="M15 15l6 6" />
          <path d="M4 4l5 5" />
        </svg>
        {t('engine2.randomLevel')}
      </button>

      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>
    </div>
  )
}
