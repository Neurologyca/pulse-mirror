import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { usePulseAuthStore } from '../store/pulseAuthStore'

export default function NotFoundPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const signedIn = usePulseAuthStore((s) => s.user !== null)

  return (
    <div className="page-gradient min-h-screen flex flex-col items-center justify-center px-6 relative overflow-hidden">
      {/* Background image — large, flush to top */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-xs pointer-events-none select-none">
        <img src="/images/purple-upside-down.svg" alt="" className="w-full" />
      </div>

      <div className="relative flex flex-col items-center gap-4 text-center">
        <p className="text-8xl font-extrabold text-pulse-primary/20 leading-none select-none">
          404
        </p>
        <h1 className="heading-page">{t('notFoundTitle')}</h1>
        <p className="text-pulse-dark-grey text-base max-w-sm">
          {t('notFoundMessage')}
        </p>
        <button
          onClick={() => navigate(signedIn ? '/home' : '/', { replace: true })}
          className="btn-primary mt-2"
        >
          {t('notFoundAction')}
        </button>
      </div>
    </div>
  )
}
