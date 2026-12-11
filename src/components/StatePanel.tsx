// Full-width feedback panel for a section that has nothing to show:
// an error (with retry) or an empty state (with a call to action).
// Only one StatePanel should be visible per section at a time.
// It does not animate itself: the route transition (AppLayout) or the parent
// AnimatePresence handles entrance, so content never fades in twice.
type Tone = 'error' | 'empty'

interface StatePanelProps {
  tone: Tone
  title: string
  message?: string
  actionLabel?: string
  onAction?: () => void
  className?: string
  /** Drop the card surface and tighten spacing (for use inside modals/cards). */
  bare?: boolean
}

export default function StatePanel({ tone, title, message, actionLabel, onAction, className = '', bare = false }: StatePanelProps) {
  const isError = tone === 'error'

  return (
    <section
      className={`flex w-full flex-col items-center gap-3 text-center ${bare ? 'py-6' : 'card p-6 py-12'} ${className}`}
    >
      <div className={`relative mb-2 flex h-14 w-14 items-center justify-center rounded-2xl bg-pulse-bg2 ${isError ? 'text-pulse-error' : 'text-pulse-primary'}`}>
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="relative w-7 h-7" aria-hidden="true">
          {isError ? (
            <>
              <path d="M12 9v4" /><path d="M12 17h.01" />
              <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
            </>
          ) : (
            <>
              <rect x="3" y="4" width="18" height="16" rx="3" /><path d="M7 15l3-3 3 2 4-5" />
            </>
          )}
        </svg>
      </div>

      <h2 className={`text-pulse-black font-bold ${bare ? 'text-base' : 'text-lg'}`} role={isError && !message ? 'alert' : undefined}>{title}</h2>
      {message && <p className="text-pulse-dark-grey text-sm max-w-sm" role={isError ? 'alert' : undefined}>{message}</p>}

      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className={isError
            ? 'group mt-2 inline-flex items-center gap-2 rounded-full border border-pulse-divider bg-white px-5 py-2 text-sm font-semibold text-pulse-black transition-all hover:border-pulse-primary hover:text-pulse-primary active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pulse-primary'
            : 'group mt-2 inline-flex items-center gap-2 rounded-full bg-pulse-primary px-5 py-2 text-sm font-semibold text-white shadow-card transition-all hover:bg-pulse-accent hover:shadow-card-hover active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pulse-primary focus-visible:ring-offset-2'}
        >
          {isError ? (
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor"
              strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
              className="w-4 h-4 transition-transform duration-300 group-hover:-rotate-90" aria-hidden="true">
              <path d="M21 12a9 9 0 1 1-2.64-6.36" /><polyline points="21 3 21 9 15 9" />
            </svg>
          ) : null}
          {actionLabel}
          {!isError ? (
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor"
              strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
              className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden="true">
              <polyline points="9 18 15 12 9 6" />
            </svg>
          ) : null}
        </button>
      )}
    </section>
  )
}
