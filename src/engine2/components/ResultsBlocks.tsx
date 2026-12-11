import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { animate, motion, useInView, useReducedMotion } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import type { InterpretationSection } from '../results/normalizeResults'
import RichText, { renderInline } from './RichText'

// Presentational blocks of the Engine 2.0 results page (Results2Page).
// Only tokens and --hci-* CSS variables; no hex values.
// Scroll-driven: blocks reveal when they enter the viewport and hide again
// when they leave it (both directions). Everything is static under
// prefers-reduced-motion.
//
// Anti-jitter: the observed element is a STATIC wrapper (never transformed);
// only an inner child moves. Observing the moving element itself made it
// cross the threshold, animate back, cross again... and vibrate. Plus
// hysteresis: a block shows once it is 10% inside the viewport edges and only
// hides when it has left the viewport completely.

const EASE = [0.22, 1, 0.36, 1] as const

function useRevealVisible(ref: RefObject<Element>): boolean {
  const entered = useInView(ref, { margin: '-10% 0px -10% 0px' })
  const anyVisible = useInView(ref)
  const [visible, setVisible] = useState(false)
  // Blocks already on screen at mount start revealing on the first frame,
  // without waiting for the IntersectionObserver's first (async) callback.
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const box = el.getBoundingClientRect()
    if (box.top < window.innerHeight * 0.9 && box.bottom > 0) setVisible(true)
  }, [ref])
  useEffect(() => {
    if (entered) setVisible(true)
    else if (!anyVisible) setVisible(false)
  }, [entered, anyVisible])
  return visible
}

// Visibility of the closest Reveal, so inner details follow their block
// instead of observing (and jittering) on their own.
const RevealContext = createContext(true)
const useBlockVisible = () => useContext(RevealContext)

// ── Scroll reveal wrapper ────────────────────────────────────────────────────

export function Reveal({
  children,
  delay = 0,
  className,
  fill = false,
  y = 28,
}: {
  children: ReactNode
  delay?: number
  className?: string
  /** Stretch to the parent's height (grid cells). */
  fill?: boolean
  y?: number
}) {
  const reduceMotion = useReducedMotion()
  const ref = useRef<HTMLDivElement>(null)
  const visible = useRevealVisible(ref)
  const innerClass = `${fill ? 'h-full ' : ''}${className ?? ''}`
  if (reduceMotion) return <div className={innerClass}>{children}</div>
  const hidden = { opacity: 0, y, scale: 0.98, filter: 'blur(4px)' }
  return (
    <div ref={ref} className={fill ? 'h-full' : undefined}>
      <motion.div
        className={innerClass}
        initial={hidden}
        animate={visible ? { opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' } : hidden}
        transition={{ duration: 0.55, delay: visible ? delay : 0, ease: EASE }}
      >
        <RevealContext.Provider value={visible}>{children}</RevealContext.Provider>
      </motion.div>
    </div>
  )
}

// Mounts heavy children (charts) only once their block has been revealed and
// its entrance has played, showing a shimmer placeholder meanwhile. Mounting
// recharts + the circumplex together with the rest of the page blocked the main
// thread and left the screen blank for seconds. Stays mounted afterwards.
const DEFER_MS = 450

export function DeferredMount({ children, placeholderClassName }: { children: ReactNode; placeholderClassName: string }) {
  const visible = useBlockVisible()
  const [mounted, setMounted] = useState(false)
  useEffect(() => {
    if (!visible || mounted) return
    const id = window.setTimeout(() => setMounted(true), DEFER_MS)
    return () => window.clearTimeout(id)
  }, [visible, mounted])
  if (mounted) return <>{children}</>
  return <div className={`skeleton-shimmer rounded-input ${placeholderClassName}`} aria-hidden="true" />
}

// Counts 0 → target each time `active` turns true, back to 0 when it turns false.
function useCountUp(target: number, active: boolean, delay: number): number {
  const reduceMotion = useReducedMotion()
  const [value, setValue] = useState(reduceMotion ? target : 0)
  useEffect(() => {
    if (reduceMotion) {
      setValue(target)
      return
    }
    if (!active) {
      setValue(0)
      return
    }
    const controls = animate(0, target, { duration: 1, delay, ease: EASE, onUpdate: setValue })
    return () => controls.stop()
  }, [target, active, delay, reduceMotion])
  return value
}

// ── Key insight (compact row) ────────────────────────────────────────────────

export function InsightHero({ headline, insight }: { headline: string | null; insight: string | null }) {
  const title = headline ?? insight
  const body = headline ? insight : null
  return (
    <Reveal>
      <InsightBody title={title} body={body} />
    </Reveal>
  )
}

function InsightBody({ title, body }: { title: string | null; body: string | null }) {
  const { t } = useTranslation()
  const reduceMotion = useReducedMotion()
  const visible = useBlockVisible()
  const shown = reduceMotion || visible
  return (
    <section
      aria-labelledby="results-insight"
      className="relative overflow-hidden rounded-card bg-pulse-primary text-white shadow-card px-4 py-3.5 md:px-5 md:py-4 flex items-start gap-3.5"
    >
      {!reduceMotion && (
        <motion.span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 -left-1/3 w-1/3 bg-gradient-to-r from-transparent via-white/15 to-transparent"
          initial={{ x: '0%' }}
          animate={{ x: visible ? '450%' : '0%' }}
          transition={visible ? { duration: 1.2, delay: 0.25, ease: 'easeInOut' } : { duration: 0 }}
        />
      )}
      <motion.span
        aria-hidden="true"
        className="relative mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15"
        initial={reduceMotion ? false : { scale: 0.6, rotate: -20, opacity: 0 }}
        animate={shown ? { scale: 1, rotate: 0, opacity: 1 } : { scale: 0.6, rotate: -20, opacity: 0 }}
        transition={reduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 380, damping: 18, delay: 0.1 }}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5">
          <path d="M3 12h4l3-8 4 16 3-8h4" />
        </svg>
      </motion.span>
      <div className="relative min-w-0 flex flex-col gap-0.5">
        <p className="text-xs font-semibold uppercase tracking-wider text-white/70">{t('engine2.results.keyInsight')}</p>
        <h2 id="results-insight" className="text-base md:text-lg font-bold leading-snug break-words">
          {title && renderInline(title, 'font-extrabold')}
        </h2>
        {body && <p className="text-sm text-white/85 leading-relaxed">{renderInline(body, 'font-semibold text-white')}</p>}
      </div>
    </section>
  )
}

// ── Indicator ring card ──────────────────────────────────────────────────────

const SIZE = 88
const R = 36
const CIRC = 2 * Math.PI * R

// value is already in display scale (displayIndicator): unit '%' only for
// Attention (% of frames); the 0..100 indices carry no "%".
export function IndicatorCard({ hciKey, value, index, unit = null }: { hciKey: string; value: number; index: number; unit?: '%' | null }) {
  const { t } = useTranslation()
  const reduceMotion = useReducedMotion()
  // The <li> is the static, observed wrapper; the inner card is what moves.
  const ref = useRef<HTMLLIElement>(null)
  const inView = useRevealVisible(ref)
  const delay = index * 0.07
  const shown = useCountUp(value, inView, delay)
  const fill = Math.min(Math.abs(value), 100) / 100
  const label = t(`engine2.results.hci.${hciKey}`, { defaultValue: hciKey.replace(/_/g, ' ') })
  const color = `var(--hci-${hciKey}, var(--color-action))`
  const rounded = Math.round(value)
  const visible = reduceMotion || inView

  return (
    <li ref={ref} aria-label={`${label}: ${rounded}${unit ?? ''}`}>
      <motion.div
        className="group h-full flex flex-col items-center gap-3 rounded-card border border-pulse-divider bg-white p-4 shadow-card hover:shadow-card-hover"
        initial={reduceMotion ? false : { opacity: 0, y: 24, scale: 0.92 }}
        animate={visible ? { opacity: 1, y: 0, scale: 1 } : { opacity: 0, y: 24, scale: 0.92 }}
        whileHover={reduceMotion ? undefined : { y: -4, transition: { duration: 0.2 } }}
        transition={reduceMotion ? { duration: 0 } : { duration: 0.5, delay: inView ? delay : 0, ease: EASE }}
      >
        <div className="relative" style={{ width: SIZE, height: SIZE }}>
          <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} aria-hidden="true" className="-rotate-90">
            <circle cx={SIZE / 2} cy={SIZE / 2} r={R} fill="none" strokeWidth={8} className="stroke-pulse-divider" />
            <motion.circle
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={R}
              fill="none"
              stroke={color}
              strokeWidth={8}
              strokeLinecap="round"
              strokeDasharray={CIRC}
              initial={reduceMotion ? false : { strokeDashoffset: CIRC }}
              animate={{ strokeDashoffset: visible ? CIRC * (1 - fill) : CIRC }}
              transition={reduceMotion || !inView ? { duration: 0 } : { duration: 1, delay: delay + 0.1, ease: EASE }}
            />
          </svg>
          <span
            aria-hidden="true"
            className={`absolute inset-0 flex items-center justify-center text-lg font-bold tabular-nums ${value < 0 ? 'text-pulse-error' : 'text-pulse-black'}`}
          >
            {Math.round(shown)}
            {unit && <span className="text-xs font-semibold text-pulse-grey">{unit}</span>}
          </span>
        </div>
        <p className="flex items-center gap-1.5 text-xs font-semibold text-pulse-dark-grey text-center leading-tight min-w-0 break-words">
          <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full transition-transform duration-200 group-hover:scale-150 motion-reduce:transition-none" style={{ backgroundColor: color }} />
          {label}
        </p>
      </motion.div>
    </li>
  )
}

// ── Interpretation section card ──────────────────────────────────────────────

type SeverityStyle = { bar: string; dot: string; text: string }

const SEVERITY_STYLE: Record<NonNullable<InterpretationSection['severity']>, SeverityStyle> = {
  info: { bar: 'bg-pulse-primary', dot: 'bg-pulse-primary', text: 'text-pulse-primary' },
  watch: { bar: 'bg-pulse-negative', dot: 'bg-pulse-negative', text: 'text-pulse-negative' },
  alert: { bar: 'bg-pulse-error', dot: 'bg-pulse-error', text: 'text-pulse-error' },
}

export function InterpretationCard({ section, index = 0 }: { section: InterpretationSection; index?: number }) {
  const delay = (index % 2) * 0.08
  return (
    <Reveal delay={delay} fill>
      <InterpretationBody section={section} delay={delay} />
    </Reveal>
  )
}

function InterpretationBody({ section, delay }: { section: InterpretationSection; delay: number }) {
  const { t } = useTranslation()
  const reduceMotion = useReducedMotion()
  const visible = useBlockVisible()
  const shown = reduceMotion || visible
  const style = section.severity ? SEVERITY_STYLE[section.severity] : null
  return (
    <motion.article
      className="relative h-full overflow-hidden rounded-card border border-pulse-divider bg-white p-5 pl-6 shadow-card hover:shadow-card-hover flex flex-col gap-2"
      whileHover={reduceMotion ? undefined : { y: -3, transition: { duration: 0.2 } }}
    >
      <motion.span
        aria-hidden="true"
        className={`absolute left-0 top-0 h-full w-1 origin-top ${style?.bar ?? 'bg-pulse-divider'}`}
        initial={reduceMotion ? false : { scaleY: 0 }}
        animate={{ scaleY: shown ? 1 : 0 }}
        transition={reduceMotion || !visible ? { duration: 0 } : { duration: 0.6, delay: delay + 0.2, ease: EASE }}
      />
      <div className="flex flex-wrap items-start justify-between gap-2">
        {section.title && <h3 className="text-base font-bold text-pulse-black min-w-0 break-words">{section.title}</h3>}
        {style && section.severity && (
          <motion.span
            className={`inline-flex items-center gap-1.5 rounded-full border border-pulse-divider bg-pulse-bg2 px-2.5 py-0.5 text-xs font-semibold ${style.text}`}
            initial={reduceMotion ? false : { opacity: 0, scale: 0.7 }}
            animate={shown ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.7 }}
            transition={reduceMotion || !visible ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 20, delay: delay + 0.3 }}
          >
            <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
            {t(`engine2.results.severity.${section.severity}`)}
          </motion.span>
        )}
      </div>
      <RichText text={section.body} className="text-sm text-pulse-dark-grey leading-relaxed" />
    </motion.article>
  )
}

// ── Section heading ──────────────────────────────────────────────────────────

export function SectionHeading({ id, title, meta }: { id: string; title: string; meta?: string }) {
  return (
    <Reveal y={12}>
      <HeadingBody id={id} title={title} meta={meta} />
    </Reveal>
  )
}

function HeadingBody({ id, title, meta }: { id: string; title: string; meta?: string }) {
  const reduceMotion = useReducedMotion()
  const visible = useBlockVisible()
  return (
    <div className="flex items-baseline justify-between gap-3">
      <h2 id={id} className="relative text-xl font-bold text-pulse-black">
        {title}
        <motion.span
          aria-hidden="true"
          className="absolute -bottom-1 left-0 h-0.5 w-8 origin-left rounded-full bg-pulse-primary"
          initial={reduceMotion ? false : { scaleX: 0 }}
          animate={{ scaleX: reduceMotion || visible ? 1 : 0 }}
          transition={reduceMotion || !visible ? { duration: 0 } : { duration: 0.5, delay: 0.2, ease: EASE }}
        />
      </h2>
      {meta && <span className="text-xs font-medium text-pulse-grey tabular-nums">{meta}</span>}
    </div>
  )
}

// ── Loading skeleton (mirrors the final layout) ──────────────────────────────

export function ResultsSkeleton() {
  const { t } = useTranslation()
  return (
    <div className="flex flex-col gap-8" role="status" aria-label={t('engine2.results.loading')}>
      <div className="skeleton-shimmer h-20 rounded-card" />
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="skeleton-shimmer h-40 rounded-card" />
        ))}
      </div>
      <div className="grid md:grid-cols-2 gap-4">
        <div className="skeleton-shimmer h-32 rounded-card" />
        <div className="skeleton-shimmer h-32 rounded-card" />
      </div>
      <div className="skeleton-shimmer h-80 rounded-card" />
    </div>
  )
}
