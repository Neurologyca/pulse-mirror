import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

// Shown while Engine processes the capture (session.stop()). The messages are
// paced, not driven by real progress: the SDK gives no intermediate events.
const MESSAGE_KEYS = ['upload', 'signals', 'indicators', 'interpret', 'results'] as const
// How long each message stays before the next one (the last one holds until
// the results are ready). Growing steps spread the wait: with a fixed 5 s the
// first four were gone in 20 s and the last one carried the whole wait.
const MESSAGE_DURATIONS_MS = [6_000, 10_000, 15_000, 20_000] as const

export default function ProcessingSkeleton() {
  const { t } = useTranslation()
  const [index, setIndex] = useState(0)

  useEffect(() => {
    // Advances after the current message's duration and holds on the last one.
    if (index >= MESSAGE_KEYS.length - 1) return
    const id = window.setTimeout(() => setIndex((i) => Math.min(i + 1, MESSAGE_KEYS.length - 1)), MESSAGE_DURATIONS_MS[index])
    return () => window.clearTimeout(id)
  }, [index])

  return (
    <div className="w-full flex flex-col items-center gap-7">
      {/* Spinning ring around a soft core */}
      <div className="relative h-20 w-20 text-pulse-primary" aria-hidden="true">
        <div
          className="absolute inset-0 rounded-full motion-safe:animate-spin [animation-duration:1.4s]"
          style={{ background: 'conic-gradient(from 0deg, transparent 0deg, currentColor 300deg, transparent 360deg)' }}
        />
        <div className="absolute inset-[5px] rounded-full bg-white" />
        <div className="absolute inset-5 rounded-full bg-pulse-primary/15 motion-safe:animate-pulse" />
      </div>

      <div className="flex flex-col items-center gap-1 text-center">
        <h2 className="text-lg font-bold text-pulse-black">{t('engine2.capture.processingTitle')}</h2>
        <p className="text-xs text-pulse-dark-grey">{t('engine2.capture.processingHint')}</p>
      </div>

      <ol className="flex w-full max-w-xs flex-col gap-2.5">
        {MESSAGE_KEYS.map((key, i) => {
          const state = i < index ? 'done' : i === index ? 'current' : 'pending'
          return (
            <li
              key={key}
              className={`flex items-center gap-3 text-sm transition-opacity duration-500 ${state === 'pending' ? 'opacity-40' : 'opacity-100'}`}
              {...(state === 'current' ? { role: 'status', 'aria-live': 'polite' as const } : {})}
            >
              <span
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full transition-colors duration-300 ${
                  state === 'done' ? 'bg-pulse-primary text-white' : state === 'current' ? 'bg-pulse-primary/15 text-pulse-primary' : 'bg-pulse-divider'
                }`}
                aria-hidden="true"
              >
                {state === 'done' && (
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="h-3 w-3">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                )}
                {state === 'current' && <span className="h-2.5 w-2.5 rounded-full border-2 border-current border-t-transparent animate-spin" />}
              </span>
              <span className={state === 'current' ? 'font-medium text-pulse-black' : 'text-pulse-dark-grey'}>
                {t(`engine2.capture.processingMessages.${key}`)}
              </span>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
