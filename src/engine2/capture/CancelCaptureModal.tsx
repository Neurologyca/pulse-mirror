import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'

interface Props {
  onKeep: () => void
  onConfirm: () => void
}

// In-app confirmation before discarding a running capture (replaces window.confirm).
// The capture keeps running behind it until the person confirms.
export default function CancelCaptureModal({ onKeep, onConfirm }: Props) {
  const { t } = useTranslation()
  const keepRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    keepRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onKeep()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onKeep])

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cancel-capture-title"
      aria-describedby="cancel-capture-body"
      className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onKeep()
      }}
    >
      <div className="bg-white rounded-card shadow-modal w-full max-w-sm p-6 flex flex-col gap-5">
        <div className="flex flex-col gap-2">
          <h2 id="cancel-capture-title" className="font-bold text-pulse-black text-lg">
            {t('engine2.capture.cancelConfirmTitle')}
          </h2>
          <p id="cancel-capture-body" className="text-sm text-pulse-dark-grey">
            {t('engine2.capture.cancelConfirmBody')}
          </p>
        </div>
        <div className="flex justify-end gap-2">
          <button
            ref={keepRef}
            type="button"
            onClick={onKeep}
            className="btn-outline focus-visible:ring-2 focus-visible:ring-pulse-primary focus-visible:outline-none"
          >
            {t('engine2.capture.cancelConfirmKeep')}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="rounded-full bg-pulse-error px-5 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-pulse-error focus-visible:ring-offset-2 focus-visible:outline-none"
          >
            {t('engine2.capture.cancelConfirmAction')}
          </button>
        </div>
      </div>
    </div>
  )
}
