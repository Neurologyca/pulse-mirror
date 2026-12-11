import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { StepFacts, StepTiming } from '@neurologyca/capture'
import { isUntimedStep, UNTIMED_STEP_MS, type StepKind } from './classifyStep'
import type { StepPrompt } from './stepPrompt'

interface Props {
  facts: StepFacts
  kind: StepKind
  /** What to show: the question (also kept on an answer step) and the answer's own cue. */
  prompt: StepPrompt
  /** How long a question stays on screen (catalogue); null when it does not say. */
  presentationSeconds: number | null
  timing: StepTiming | null
  speaking: boolean
  stepNumber: number
  totalSteps: number
  /** The person pressed the button and the step is being closed in Engine. */
  finishing: boolean
  onFinish: () => void
  onMediaEnded: () => void
}

function seconds(ms: number | null | undefined): number | null {
  return ms === null || ms === undefined ? null : Math.max(0, Math.ceil(ms / 1000))
}

// Question text sized by length, so a long question never pushes the timer
// and the "Next" button below the fold. The max height with its own scroll is
// the safety net for extreme lengths: only the text scrolls, never the controls.
export function questionTextClass(text: string | null): string {
  const base = 'font-semibold leading-snug text-pulse-black max-w-2xl [text-wrap:balance] max-h-[40vh] overflow-y-auto'
  const len = text?.length ?? 0
  if (len > 220) return `${base} text-base md:text-lg`
  if (len > 140) return `${base} text-lg md:text-xl`
  if (len > 80) return `${base} text-xl md:text-2xl`
  return `${base} text-2xl md:text-3xl`
}

// The phase a paced breathing step is in, from the time elapsed.
export function breathingPhase(facts: StepFacts, elapsedMs: number): StepFacts['phases'][number] | null {
  const cycleMs = facts.phases.reduce((acc, p) => acc + p.seconds * 1000, 0)
  if (cycleMs <= 0) return null
  let t = elapsedMs % cycleMs
  for (const phase of facts.phases) {
    t -= phase.seconds * 1000
    if (t < 0) return phase
  }
  return facts.phases[facts.phases.length - 1] ?? null
}

// Draws one plan step. Purely presentational: when a step ends is decided by
// CapturePage (its clock, the voice, the button).
export default function CaptureStepView({ facts, kind, prompt, presentationSeconds, timing, speaking, stepNumber, totalSteps, finishing, onFinish, onMediaEnded }: Props) {
  const { t } = useTranslation()
  const remaining = seconds(timing?.remainingMs)
  // Only with the step's clock running and its minimum passed: before the
  // first tick (timing null) the button used to look active and do nothing.
  // Never while the voice is still reading the question.
  const canFinish = timing !== null && timing.minReached !== false && !finishing && !speaking
  const availableIn =
    timing && timing.minReached === false && timing.minMs !== null ? seconds(timing.minMs - timing.elapsedMs) : null

  const eyebrow = (
    <p className="text-xs font-semibold uppercase tracking-wider text-pulse-grey tabular-nums">
      {t('engine2.capture.stepOf', { current: stepNumber, total: totalSteps })}
    </p>
  )

  // Elapsed share of the step, when Engine gives both ends of the window.
  const fraction =
    timing && timing.remainingMs !== null && timing.remainingMs !== undefined
      ? timing.elapsedMs / Math.max(1, timing.elapsedMs + timing.remainingMs)
      : null

  // While the voice reads, the step cannot end, so no countdown is shown (it
  // would reach 0 with the question still running); the placeholder keeps the layout.
  const timeBar = (secs: number | null, share: number | null) => {
    if (secs === null) return null
    if (speaking) return <div className="h-5" aria-hidden="true" />
    const label =
      secs >= 60
        ? t('engine2.capture.remainingMinutes', { time: `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}` })
        : t('engine2.capture.remaining', { seconds: secs })
    return <TimeBar fraction={share} label={label} />
  }

  const actionButton = (label: string) => (
    <div className="flex flex-col items-center gap-1.5">
      <button
        type="button"
        onClick={onFinish}
        disabled={!canFinish}
        aria-busy={finishing}
        className="group mt-2 inline-flex min-w-[11rem] items-center justify-center gap-2 rounded-full bg-pulse-primary px-7 py-3 text-sm font-semibold text-white shadow-card transition-all duration-200 hover:bg-pulse-accent hover:shadow-card-hover active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pulse-primary focus-visible:ring-offset-2"
      >
        {finishing ? (
          <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" aria-hidden="true" />
        ) : (
          <>
            {label}
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"
              strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4 transition-transform duration-200 group-enabled:group-hover:translate-x-0.5" aria-hidden="true">
              <path d="M5 12h14" /><path d="m13 6 6 6-6 6" />
            </svg>
          </>
        )}
      </button>
      {availableIn !== null && availableIn > 0 && (
        <p className="text-xs text-pulse-dark-grey tabular-nums" aria-live="off">
          {t('engine2.capture.availableIn', { seconds: availableIn })}
        </p>
      )}
    </div>
  )

  if (kind === 'unsupported') {
    return (
      <div className="flex w-full flex-col items-center gap-5 text-center">
        {eyebrow}
        <p role="alert" className="text-pulse-error text-sm max-w-md">
          {t('engine2.capture.unsupported', { type: facts.type })}
        </p>
        {actionButton(t('engine2.capture.continue'))}
      </div>
    )
  }

  if (kind === 'question') {
    // Shown until presentationSeconds (then it passes on its own); "Next" from minReached.
    const presentationMs = presentationSeconds !== null ? presentationSeconds * 1000 : null
    const elapsed = timing?.elapsedMs ?? 0
    return (
      <div className="flex w-full flex-col items-center gap-5 text-center">
        {eyebrow}
        <KindBadge tone="primary" indicator={<SoundBars active={speaking} />}>
          {t('engine2.capture.listen')}
        </KindBadge>
        <p className={questionTextClass(prompt.text)} aria-live="polite">
          {prompt.text}
        </p>
        {presentationMs !== null
          ? timeBar(seconds(presentationMs - elapsed), Math.min(1, elapsed / Math.max(1, presentationMs)))
          : timeBar(remaining, fraction)}
        {actionButton(t('engine2.capture.next'))}
      </div>
    )
  }

  if (kind === 'breathing') {
    const phase = breathingPhase(facts, timing?.elapsedMs ?? 0)
    const label = phase?.mediaPid ? facts.texts.find((x) => x.mediaPid === phase.mediaPid)?.body : null
    const text = label ? (Object.values(label)[0] ?? '') : phase?.phase ?? ''
    const inhale = phase?.phase === 'in'
    const duration = { transitionDuration: `${(phase?.seconds ?? 1) * 1000}ms` }
    return (
      <div className="flex w-full flex-col items-center gap-6 text-center">
        {eyebrow}
        <KindBadge tone="primary">{t('engine2.capture.breathe')}</KindBadge>
        <div className="relative flex h-56 w-56 items-center justify-center" aria-hidden="true">
          <div
            className={`absolute inset-0 rounded-full bg-pulse-primary/10 transition-transform ease-in-out ${inhale ? 'scale-100' : 'scale-50'}`}
            style={duration}
          />
          <div
            className={`absolute inset-6 rounded-full bg-pulse-primary/15 transition-transform ease-in-out ${inhale ? 'scale-100' : 'scale-[0.55]'}`}
            style={duration}
          />
          <div
            className={`h-24 w-24 rounded-full border-4 border-pulse-primary bg-pulse-primary/20 shadow-card transition-transform ease-in-out ${inhale ? 'scale-125' : 'scale-75'}`}
            style={duration}
          />
        </div>
        <p className="text-2xl font-semibold text-pulse-black" aria-live="polite">
          {text}
        </p>
        {timeBar(remaining, fraction)}
      </div>
    )
  }

  if (kind === 'media') {
    const asset = facts.assets[0]
    const isVideo = asset ? /\.(mp4|webm|mov|m4v)(\?|$)/i.test(asset.location) : false
    return (
      <div className="flex w-full flex-col items-center gap-5 text-center">
        {eyebrow}
        {facts.text && <p className="text-lg md:text-xl font-semibold text-pulse-black max-w-2xl [text-wrap:balance]">{facts.text.value}</p>}
        {asset && isVideo && (
          <video src={asset.location} autoPlay playsInline onEnded={onMediaEnded} className="max-h-[50vh] max-w-full rounded-2xl shadow-card ring-1 ring-pulse-divider" />
        )}
        {asset && !isVideo && (
          <img src={asset.location} alt="" className="max-h-[50vh] max-w-full rounded-2xl object-contain shadow-card ring-1 ring-pulse-divider" />
        )}
        {timeBar(remaining, fraction)}
        {actionButton(t('engine2.capture.next'))}
      </div>
    )
  }

  // response and timed
  const untimed = isUntimedStep(facts, kind)
  const untimedRemaining = untimed ? seconds(UNTIMED_STEP_MS - (timing?.elapsedMs ?? 0)) : null
  const untimedFraction = untimed ? Math.min(1, (timing?.elapsedMs ?? 0) / UNTIMED_STEP_MS) : null
  return (
    <div className="flex w-full flex-col items-center gap-5 text-center">
      {eyebrow}
      {kind === 'response' ? (
        <KindBadge tone="error" indicator={<RecDot />}>{t('engine2.capture.answerNow')}</KindBadge>
      ) : (
        <KindBadge tone="primary" indicator={<RecDot tone="primary" />}>{t('engine2.capture.capturing')}</KindBadge>
      )}
      {prompt.text && (
        <p className={questionTextClass(prompt.text)}>{prompt.text}</p>
      )}
      {/* An answer after a question: its own media is an indication, under the question and never read aloud. */}
      {prompt.cue && <p className="text-base text-pulse-dark-grey max-w-2xl [text-wrap:balance]">{prompt.cue}</p>}
      {untimed ? timeBar(untimedRemaining, untimedFraction) : timeBar(remaining, fraction)}
      {kind === 'response' && remaining !== null && (
        <p className="text-xs text-pulse-dark-grey">{t('engine2.capture.autoSubmit')}</p>
      )}
      {!untimed && actionButton(kind === 'response' ? t('engine2.capture.finishAnswer') : t('engine2.capture.next'))}
    </div>
  )
}

function KindBadge({ tone, indicator, children }: { tone: 'primary' | 'error'; indicator?: ReactNode; children: ReactNode }) {
  const color = tone === 'error' ? 'bg-pulse-error/10 text-pulse-error' : 'bg-pulse-primary/10 text-pulse-primary'
  return (
    <span className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wider ${color}`}>
      {indicator}
      {children}
    </span>
  )
}

// Equalizer bars while the question is read aloud; flat when silent.
function SoundBars({ active }: { active: boolean }) {
  return (
    <span className="flex h-3.5 items-end gap-[3px]" aria-hidden="true">
      {[0, 1, 2, 3].map((i) => (
        <span
          key={i}
          className="w-[3px] h-full origin-bottom rounded-full bg-current transition-transform duration-300"
          style={
            active
              ? { animation: `wavebar 0.5s ease-in-out ${i * 0.12}s infinite alternate` }
              : { transform: 'scaleY(0.3)' }
          }
        />
      ))}
    </span>
  )
}

// Recording indicator: a small dot with a soft halo.
function RecDot({ tone = 'error' }: { tone?: 'primary' | 'error' }) {
  const bg = tone === 'error' ? 'bg-pulse-error' : 'bg-pulse-primary'
  return (
    <span className="relative flex h-2 w-2" aria-hidden="true">
      <span className={`absolute inline-flex h-full w-full rounded-full ${bg} opacity-60 motion-safe:animate-ping`} />
      <span className={`relative inline-flex h-2 w-2 rounded-full ${bg}`} />
    </span>
  )
}

// Remaining time as a thin bar plus seconds. Without both ends of the window
// only the seconds are shown.
function TimeBar({ fraction, label }: { fraction: number | null; label: string }) {
  return (
    <div className="flex w-full max-w-xs items-center gap-3" aria-live="off">
      {fraction !== null && (
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-pulse-divider" aria-hidden="true">
          <div
            className="h-full rounded-full bg-pulse-primary transition-[width] duration-300 ease-linear"
            style={{ width: `${Math.min(100, Math.max(0, fraction * 100))}%` }}
          />
        </div>
      )}
      <span className={`text-sm font-medium text-pulse-dark-grey tabular-nums ${fraction === null ? 'mx-auto' : ''}`}>{label}</span>
    </div>
  )
}
