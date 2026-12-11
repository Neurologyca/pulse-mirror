import type { RefObject } from 'react'
import { useTranslation } from 'react-i18next'

interface Props {
  /** Where the SDK's camera feed is mounted (hidden: it is what is captured). */
  previewRef: RefObject<HTMLDivElement>
  remainingSeconds: number
  totalSeconds: number
  error: string | null
  onRetry: () => void
  onSkip: () => void
}

const RADIUS = 72
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

// The calibration (captureBaseline) before the session: the person looks at a
// circle that fills up. Purely presentational; CapturePage runs the capture.
export default function CaptureBaselineView({ previewRef, remainingSeconds, totalSeconds, error, onRetry, onSkip }: Props) {
  const { t } = useTranslation()

  return (
    <section className="card w-full max-w-md p-6 md:p-8 flex flex-col items-center gap-5">
      <div className="flex flex-col items-center gap-2 text-center">
        <span className="inline-flex items-center gap-2 rounded-full bg-pulse-primary/10 px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wider text-pulse-black">
          <span className="relative flex h-2 w-2" aria-hidden="true">
            <span className="absolute inline-flex h-full w-full rounded-full bg-pulse-primary opacity-60 motion-safe:animate-ping" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-pulse-primary" />
          </span>
          {t('engine2.capture.calibrationBadge')}
        </span>
        <h2 className="hidden font-bold text-pulse-black text-xl">{t('engine2.capture.calibrationTitle')}</h2>
      </div>

      {/* Instruction above the circle (2026-11-06): read it before looking at the ring. */}
      {!error && (
        <div className="flex flex-col items-center gap-1 text-center" role="status">
          <p className="hidden text-4xl font-bold text-pulse-black tabular-nums" aria-label={t('engine2.capture.remaining', { seconds: remainingSeconds })}>
            {remainingSeconds}
          </p>
          <p className="text-sm text-pulse-dark-grey">{t('baselineInstruction')}</p>
        </div>
      )}

      {/* Fixed height, not 4:3: the feed is invisible, the box only frames the 160px ring (a 4:3 box overflowed laptop viewports). */}
      <div className="relative h-52 w-full rounded-2xl overflow-hidden bg-pulse-bg2">
        <div ref={previewRef} className="absolute inset-0 opacity-0 pointer-events-none" aria-hidden="true" />
        {!error && (
          <div className="absolute inset-0 flex items-center justify-center" aria-hidden="true">
            <div className="relative flex items-center justify-center w-40 h-40">
              <svg width="160" height="160" viewBox="0 0 160 160" className="absolute inset-0 -rotate-90 text-pulse-primary">
                <circle cx="80" cy="80" r={RADIUS} fill="none" stroke="currentColor" strokeOpacity="0.18" strokeWidth="4" />
                <circle
                  cx="80"
                  cy="80"
                  r={RADIUS}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="4"
                  strokeDasharray={CIRCUMFERENCE}
                  strokeDashoffset={CIRCUMFERENCE * (remainingSeconds / totalSeconds)}
                  strokeLinecap="round"
                  style={{ transition: 'stroke-dashoffset 0.9s linear' }}
                />
              </svg>
              <div className="w-20 h-20 rounded-full bg-pulse-black shadow-card-hover" />
            </div>
          </div>
        )}
      </div>

      {error && (
        <>
          <p role="alert" className="text-sm text-pulse-error text-center">
            {error}
          </p>
          <div className="w-full flex flex-col gap-2">
            <button type="button" onClick={onRetry} className="w-full rounded-full bg-pulse-primary px-6 py-3 text-sm font-semibold text-white shadow-card transition-all duration-200 hover:bg-pulse-accent hover:shadow-card-hover active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pulse-primary focus-visible:ring-offset-2">
              {t('baselineRepeatBtn')}
            </button>
            <button
              type="button"
              onClick={onSkip}
              className="w-full rounded-full py-2.5 text-sm font-medium text-pulse-dark-grey transition-colors hover:text-pulse-black focus-visible:ring-2 focus-visible:ring-pulse-primary focus-visible:outline-none"
            >
              {t('engine2.capture.skipCalibration')}
            </button>
          </div>
        </>
      )}
    </section>
  )
}
