import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { useInView, useReducedMotion } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import type { HciTimeline } from '../results/normalizeResults'
import type { PlaybackSync } from '../results/playbackSync'

// Results timeline with playback (Engine 2.0): every selected HCI as a line,
// a playhead that lights each curve as it passes (the rest stays as a faint
// ghost), live meters for the visible HCIs, speed control, scrubber, and
// hover-to-explore while paused (click pins the instant). Complete at rest;
// plays once from the start the first time it scrolls into view.
// With `sync`, it plays in step with the circumplex temporal-evolution tab:
// while that tab is visible, play/pause/seek here drive the circumplex and the
// timeline follows the circumplex's frames ("follow" mode, its own clock
// stops and the speed is the circumplex's); play/pause/seek there drive this.

const SPEEDS = [1, 6, 12] as const
const INTRO_MS = 3000
const M = { l: 34, r: 12, t: 20, b: 26 }
// Thumb diameter of .range-scrub (src/index.css); keep both in sync.
const SCRUB_THUMB = 16

function monotonePath(xs: number[], ys: number[]): string {
  const n = xs.length
  if (n < 2) return ''
  const dx: number[] = []
  const m: number[] = []
  for (let i = 0; i < n - 1; i++) {
    dx[i] = xs[i + 1] - xs[i]
    m[i] = (ys[i + 1] - ys[i]) / dx[i]
  }
  const t: number[] = new Array(n)
  t[0] = m[0]
  t[n - 1] = m[n - 2]
  for (let i = 1; i < n - 1; i++) t[i] = m[i - 1] * m[i] <= 0 ? 0 : (m[i - 1] + m[i]) / 2
  for (let i = 0; i < n - 1; i++) {
    if (m[i] === 0) {
      t[i] = 0
      t[i + 1] = 0
      continue
    }
    const a = t[i] / m[i]
    const b = t[i + 1] / m[i]
    const h = a * a + b * b
    if (h > 9) {
      const s = 3 / Math.sqrt(h)
      t[i] = s * a * m[i]
      t[i + 1] = s * b * m[i]
    }
  }
  let d = `M${xs[0].toFixed(2)},${ys[0].toFixed(2)}`
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i] / 3
    d += `C${(xs[i] + h).toFixed(2)},${(ys[i] + t[i] * h).toFixed(2)} ${(xs[i + 1] - h).toFixed(2)},${(ys[i + 1] - t[i + 1] * h).toFixed(2)} ${xs[i + 1].toFixed(2)},${ys[i + 1].toFixed(2)}`
  }
  return d
}

const clock = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`
const color = (k: string) => `var(--hci-${k}, var(--color-action))`

export default function HciPlayback({ timeline, keys, sync }: { timeline: HciTimeline; keys: readonly string[]; sync?: PlaybackSync }) {
  const { t } = useTranslation()
  const reduceMotion = useReducedMotion()
  const uid = useId().replace(/:/g, '')
  const all = useMemo(() => keys.filter((k) => timeline.series[k]), [keys, timeline])
  const [hidden, setHidden] = useState<Set<string>>(() => new Set())
  const [pos, setPos] = useState(1)
  const [hoverPos, setHoverPos] = useState<number | null>(null)
  const [playing, setPlaying] = useState(false)
  // Following the circumplex animation (it is the clock).
  const [follow, setFollow] = useState(false)
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(12)
  const [highlight, setHighlight] = useState<string | null>(null)
  const [width, setWidth] = useState(0)

  const boxRef = useRef<HTMLDivElement>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const posRef = useRef(pos)
  posRef.current = pos
  // The first-view autoplay runs the whole session in INTRO_MS, whatever the speed;
  // any interaction (pause, seek, speed, play) ends it.
  const introRef = useRef(false)

  const label = useCallback((k: string) => t(`engine2.results.hci.${k}`, { defaultValue: k.replace(/_/g, ' ') }), [t])
  const visible = all.filter((k) => !hidden.has(k))
  const { t: T, series, durationS } = timeline
  const N = T.length

  // Width tracking.
  useEffect(() => {
    const el = boxRef.current
    if (!el) return
    const ro = new ResizeObserver(() => setWidth(el.clientWidth))
    ro.observe(el)
    setWidth(el.clientWidth)
    return () => ro.disconnect()
  }, [])

  // Playback loop.
  useEffect(() => {
    if (!playing) return
    let raf = 0
    let last = performance.now()
    const perMs = introRef.current ? 1 / INTRO_MS : speed / (durationS * 1000)
    const tick = (now: number) => {
      // The first rAF timestamp can precede `last` (it is the frame's start time),
      // so the delta can be negative: clamp to 0 to keep the index in range.
      const next = Math.max(0, Math.min(1, posRef.current + (now - last) * perMs))
      last = now
      setPos(next)
      if (next >= 1) {
        introRef.current = false
        setPlaying(false)
        return
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [playing, speed, durationS])

  // Events from the circumplex.
  useEffect(() => {
    if (!sync) return
    return sync.subscribe((e) => {
      if (e.from !== 'circumplex') return
      if (e.type === 'play') {
        setPlaying(false)
        setFollow(true)
        setPos(e.pos)
      } else if (e.type === 'pause') {
        setFollow(false)
      } else {
        setPos(e.pos)
      }
    })
  }, [sync])

  // Play once from the start on first view.
  const inView = useInView(rootRef, { once: true, amount: 0.35 })
  useEffect(() => {
    if (!inView || reduceMotion) return
    introRef.current = true
    setPos(0)
    setPlaying(true)
  }, [inView, reduceMotion])

  const active = playing || follow
  const stop = () => {
    introRef.current = false
    setPlaying(false)
    if (follow) setFollow(false)
    sync?.emit({ type: 'pause', pos: posRef.current, from: 'timeline' })
  }
  const togglePlay = () => {
    if (active) return stop()
    introRef.current = false
    const start = posRef.current >= 0.999 ? 0 : posRef.current
    setPos(start)
    if (sync?.circumplexAvailable) {
      setFollow(true)
      sync.emit({ type: 'play', pos: start, from: 'timeline' })
    } else {
      setPlaying(true)
    }
  }
  const seek = (p: number) => {
    introRef.current = false
    setPlaying(false)
    setFollow(false)
    setPos(p)
    sync?.emit({ type: 'seek', pos: p, from: 'timeline' })
  }

  // Geometry.
  const W = width
  const H = W < 560 ? 280 : 380
  const plotW = Math.max(1, W - M.l - M.r)
  const x = (s: number) => M.l + (s / durationS) * plotW
  const y = (v: number) => M.t + (1 - v / 100) * (H - M.t - M.b)
  const xs = useMemo(() => T.map((s) => M.l + (s / durationS) * plotW), [T, durationS, plotW])
  const paths = useMemo(
    () => Object.fromEntries(all.map((k) => [k, monotonePath(xs, series[k].map((v) => M.t + (1 - v / 100) * (H - M.t - M.b)))])),
    [all, xs, series, H],
  )

  const shownPos = !active && hoverPos !== null ? hoverPos : pos
  const f = shownPos * (N - 1)
  const i0 = Math.floor(f)
  const i1 = Math.min(N - 1, i0 + 1)
  const a = f - i0
  const headX = (xs[i0] ?? M.l) + ((xs[i1] ?? M.l) - (xs[i0] ?? M.l)) * a
  const valueAt = (k: string) => series[k][i0] + (series[k][i1] - series[k][i0]) * a
  const values = visible.map((k) => [k, valueAt(k)] as const)
  const lead = values.reduce<string | null>((best, [k, v]) => (best === null || v > valueAt(best) ? k : best), null)
  const showArea = visible.length <= 3
  const ticks: number[] = []
  for (let s = 0; s <= durationS; s += durationS > 90 ? 20 : 10) ticks.push(s)

  const posFromEvent = (e: { clientX: number; currentTarget: SVGRectElement }) => {
    const r = e.currentTarget.ownerSVGElement!.getBoundingClientRect()
    return Math.max(0, Math.min(1, (e.clientX - r.left - M.l) / plotW))
  }

  const toggleKey = (k: string) =>
    setHidden((prev) => {
      const next = new Set(prev)
      if (next.has(k)) next.delete(k)
      else next.add(k)
      return next
    })
  const allOn = hidden.size === 0
  const noneOn = visible.length === 0

  const pill = (active: boolean) =>
    `rounded-full px-3 py-1 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pulse-primary ${
      active ? 'bg-white text-pulse-black shadow-card' : 'text-pulse-dark-grey hover:text-pulse-black'
    }`

  return (
    <div ref={rootRef} className="flex flex-col gap-4">
      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div role="group" aria-label={t('engine2.results.playback.quickSelect')} className="inline-flex rounded-full border border-pulse-divider bg-pulse-bg2 p-0.5">
            <button type="button" aria-pressed={allOn} onClick={() => setHidden(new Set())} className={pill(allOn)}>
              {t('engine2.results.playback.all')}
            </button>
            <button type="button" aria-pressed={noneOn} onClick={() => setHidden(new Set(all))} className={pill(noneOn)}>
              {t('engine2.results.playback.none')}
            </button>
          </div>
          <span className="text-xs text-pulse-grey tabular-nums">
            {t('engine2.results.playback.count', { count: visible.length, total: all.length })}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label={t('engine2.results.playback.speed')}
            title={follow ? t('engine2.results.playback.speedFollows') : undefined}
            className={`inline-flex rounded-full border border-pulse-divider bg-pulse-bg2 p-0.5 ${follow ? 'opacity-40' : ''}`}
          >
            {SPEEDS.map((s) => (
              <button key={s} type="button" disabled={follow} aria-pressed={speed === s} onClick={() => {
                  introRef.current = false
                  setSpeed(s)
                }} className={`${pill(speed === s)} disabled:cursor-not-allowed`}>
                x{s}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={togglePlay}
            className="inline-flex items-center gap-2 rounded-full bg-pulse-primary px-4 py-2 text-sm font-semibold text-white shadow-card transition-all hover:bg-pulse-accent active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pulse-primary focus-visible:ring-offset-2"
          >
            <svg viewBox="0 0 24 24" fill="currentColor" className="h-3.5 w-3.5" aria-hidden="true">
              {active ? <path d="M6 4h4v16H6zM14 4h4v16h-4z" /> : <path d="M7 4.5v15l13-7.5z" />}
            </svg>
            {active ? t('engine2.results.playback.pause') : t('engine2.results.playback.play')}
          </button>
        </div>
      </div>

      {/* Filter chips */}
      <div className="flex flex-wrap gap-1.5">
        {all.map((k) => {
          const on = !hidden.has(k)
          return (
            <button
              key={k}
              type="button"
              aria-pressed={on}
              onClick={() => toggleKey(k)}
              onMouseEnter={() => on && setHighlight(k)}
              onMouseLeave={() => setHighlight(null)}
              onFocus={() => on && setHighlight(k)}
              onBlur={() => setHighlight(null)}
              className={`inline-flex items-center gap-1.5 rounded-full border border-pulse-divider bg-white px-2.5 py-1 text-xs font-semibold text-pulse-black transition-opacity hover:border-pulse-grey focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pulse-primary ${on ? '' : 'opacity-40'}`}
            >
              <span
                aria-hidden="true"
                className="h-2 w-2 rounded-full"
                style={on ? { backgroundColor: color(k) } : { boxShadow: 'inset 0 0 0 1.5px var(--color-text-secondary, currentColor)' }}
              />
              {label(k)}
            </button>
          )
        })}
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_15rem] items-start">
        {/* Chart */}
        <div ref={boxRef} className="min-w-0">
          {noneOn ? (
            <p className="py-16 text-center text-sm text-pulse-grey">{t('engine2.results.playback.empty')}</p>
          ) : (
            W > 0 && (
              <svg
                viewBox={`0 0 ${W} ${H}`}
                width={W}
                height={H}
                role="img"
                aria-label={t('engine2.results.playback.chartLabel', { count: visible.length })}
                className="block overflow-visible"
              >
                <defs>
                  <clipPath id={`${uid}-clip`}>
                    <rect x={0} y={0} width={Math.max(0, headX)} height={H} />
                  </clipPath>
                  {showArea &&
                    visible.map((k) => (
                      <linearGradient key={k} id={`${uid}-g-${k}`} x1={0} y1={0} x2={0} y2={1}>
                        <stop offset="0%" stopColor={color(k)} stopOpacity={0.28} />
                        <stop offset="100%" stopColor={color(k)} stopOpacity={0.01} />
                      </linearGradient>
                    ))}
                </defs>
                {[0, 25, 50, 75, 100].map((v) => (
                  <g key={v}>
                    <line x1={M.l} x2={W - M.r} y1={y(v)} y2={y(v)} className="stroke-pulse-divider" />
                    <text x={M.l - 8} y={y(v) + 3.5} textAnchor="end" fontSize={10.5} className="fill-pulse-grey tabular-nums">
                      {v}
                    </text>
                  </g>
                ))}
                {ticks.map((s) => (
                  <text key={s} x={x(s)} y={H - 6} textAnchor="middle" fontSize={10.5} className="fill-pulse-grey tabular-nums">
                    {s}s
                  </text>
                ))}
                {/* Ghosts (whole session, faint) */}
                {visible.map((k) => (
                  <path key={`g-${k}`} d={paths[k]} fill="none" stroke={color(k)} strokeWidth={1.5} opacity={highlight && highlight !== k ? 0.05 : 0.16} />
                ))}
                {/* Lit part, up to the playhead */}
                <g clipPath={`url(#${uid}-clip)`}>
                  {showArea &&
                    visible.map((k) => (
                      <path
                        key={`a-${k}`}
                        d={`${paths[k]}L${xs[N - 1]},${y(0)}L${xs[0]},${y(0)}Z`}
                        fill={`url(#${uid}-g-${k})`}
                        opacity={highlight && highlight !== k ? 0.1 : 1}
                      />
                    ))}
                  {visible.map((k) => (
                    <path
                      key={`l-${k}`}
                      d={paths[k]}
                      fill="none"
                      stroke={color(k)}
                      strokeWidth={visible.length > 5 ? 2 : 2.4}
                      strokeLinecap="round"
                      opacity={highlight && highlight !== k ? 0.12 : 1}
                      className="transition-opacity duration-200"
                    />
                  ))}
                </g>
                {/* Playhead */}
                <line x1={headX} x2={headX} y1={M.t - 4} y2={H - M.b} className="stroke-pulse-black" strokeWidth={1.2} opacity={0.5} />
                <text
                  x={Math.min(W - M.r - 18, Math.max(M.l + 18, headX))}
                  y={M.t - 8}
                  textAnchor="middle"
                  fontSize={10.5}
                  className="fill-pulse-dark-grey tabular-nums"
                >
                  {clock(shownPos * durationS)}
                </text>
                {values.map(([k, v]) => (
                  <circle
                    key={`d-${k}`}
                    cx={headX}
                    cy={y(v)}
                    r={4}
                    fill="var(--color-surface, white)"
                    stroke={color(k)}
                    strokeWidth={2.5}
                    opacity={highlight && highlight !== k ? 0.15 : 1}
                  />
                ))}
                <rect
                  x={M.l}
                  y={M.t}
                  width={plotW}
                  height={H - M.t - M.b}
                  fill="transparent"
                  onPointerMove={(e) => !active && setHoverPos(posFromEvent(e))}
                  onPointerLeave={() => setHoverPos(null)}
                  onClick={(e) => {
                    seek(posFromEvent(e))
                    setHoverPos(null)
                  }}
                />
              </svg>
            )
          )}
          {/* Scrubber: spans exactly the plot's time axis (M.l .. W - M.r), so
              a second on the slider sits under the same second on the chart.
              The thumb's centre reaches both ends: the input is widened by
              one thumb (SCRUB_THUMB) and shifted left by half of it. */}
          {W > 0 && (
            <div className="mt-1">
              <label htmlFor={`${uid}-scrub`} className="sr-only">
                {t('engine2.results.playback.instant')}
              </label>
              <input
                id={`${uid}-scrub`}
                type="range"
                min={0}
                max={1000}
                value={Math.round(pos * 1000)}
                onChange={(e) => seek(Number(e.target.value) / 1000)}
                aria-valuetext={clock(pos * durationS)}
                className="range-scrub block"
                style={{ marginLeft: M.l - SCRUB_THUMB / 2, width: plotW + SCRUB_THUMB }}
              />
            </div>
          )}
        </div>

        {/* Live meters */}
        <div className="flex flex-col gap-3 rounded-card border border-pulse-divider bg-pulse-bg2 p-4">
          <p className="text-2xl font-bold tabular-nums text-pulse-black">
            {clock(shownPos * durationS)} <span className="text-xs font-normal text-pulse-grey">/ {clock(durationS)}</span>
          </p>
          <ul className="flex flex-col gap-2">
            {values.map(([k, v]) => (
              <li key={k} className={`grid grid-cols-[1fr_auto] gap-x-2.5 gap-y-1 text-xs transition-opacity ${highlight && highlight !== k ? 'opacity-40' : ''}`}>
                <span className={`font-semibold ${k === lead ? 'text-pulse-black' : 'text-pulse-dark-grey'}`}>{label(k)}</span>
                <b className="text-right tabular-nums text-pulse-black">{Math.round(v)}</b>
                <span className="col-span-2 h-1.5 overflow-hidden rounded-full bg-pulse-divider">
                  <span className="block h-full origin-left rounded-full" style={{ backgroundColor: color(k), transform: `scaleX(${v / 100})` }} />
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>

    </div>
  )
}
