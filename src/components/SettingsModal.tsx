import { useState, useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { useThemeStore } from '../store/themeStore'
import BaselineCaptureModal from '../engine2/components/BaselineCaptureModal2'
import { getBaselineStatus } from '../engine2/baseline'
import { createPortal } from 'react-dom'
import StatePanel from './StatePanel'
import { ContactContent } from './ContactModal'

type Section = 'general' | 'tools' | 'baseline' | 'contact'

interface Props {
  onClose: () => void
  onSignOut: () => void
  baselineExpired?: boolean | null
}

export default function SettingsModal({ onClose, onSignOut, baselineExpired }: Props) {
  const { t } = useTranslation()
  const [section, setSection] = useState<Section>('general')
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false)

  type NavItem = { id: Section; label: string; icon: React.ReactNode; alert?: boolean }
  const navItems: NavItem[] = [
    { id: 'general',  label: t('settingsSectionGeneral'),  icon: <GlobeIcon /> },
    { id: 'tools',    label: t('settingsSectionTools'),    icon: <WrenchIcon /> },
    { id: 'baseline', label: t('baselineTitle'),           icon: <BaselineNavIcon />, alert: baselineExpired === true },
    { id: 'contact',  label: t('settingsSectionContact'),  icon: <MailNavIcon /> },
  ]

  function handleSignOut() {
    onSignOut()
    onClose()
  }

  return (
    <div
      className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
        className="bg-white rounded-card shadow-modal flex overflow-hidden"
        style={{
          width: '680px',
          height: '520px',
          maxWidth:  'calc(100vw - 2rem)',
          maxHeight: 'calc(100vh - 2rem)',
        }}
      >
        {/* Left sidebar */}
        <div className="w-44 bg-pulse-bg border-r border-pulse-divider flex flex-col flex-shrink-0">
          <div className="px-4 py-5 border-b border-pulse-divider">
            <h2 id="settings-title" className="font-bold text-pulse-black text-base">
              {t('settingsLabel')}
            </h2>
          </div>
          <nav className="flex-1 px-2 py-3 flex flex-col gap-0.5">
            {navItems.map((item) => (
              <button
                key={item.id}
                onClick={() => setSection(item.id)}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium text-left transition-colors w-full border ${
                  section === item.id
                    ? 'bg-pulse-nav-active border-pulse-nav-border text-pulse-black'
                    : 'text-pulse-dark-grey hover:bg-pulse-divider/50 border-transparent'
                }`}
              >
                <span className="relative flex-shrink-0">
                  {item.icon}
                  {item.alert && (
                    <span className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-red-500" />
                  )}
                </span>
                {item.label}
              </button>
            ))}
          </nav>

          {/* Logout — pinned to bottom of sidebar */}
          <div className="px-2 pb-3 border-t border-pulse-divider pt-2">
            <button
              onClick={() => setShowLogoutConfirm(true)}
              className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium w-full text-left transition-colors text-pulse-dark-grey hover:text-pulse-error hover:bg-red-50 border border-transparent"
            >
              <LogoutIcon />
              {t('logoutText')}
            </button>
          </div>
        </div>

        {/* Right content */}
        <div className="flex-1 flex flex-col min-h-0 min-w-0">
          <div className="flex items-center justify-between px-6 py-4 border-b border-pulse-divider flex-shrink-0">
            <p className="font-semibold text-pulse-black text-sm">
              {navItems.find((n) => n.id === section)?.label}
            </p>
            <button
              onClick={onClose}
              className="text-pulse-grey hover:text-pulse-black transition-colors p-1 focus-visible:ring-2 focus-visible:ring-pulse-primary rounded-sm"
              aria-label={t('closeLabel')}
            >
              <CloseIcon />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto px-6 py-5">
            {section === 'general'  && <GeneralSection />}
            {section === 'tools'    && <ToolsSection onClose={onClose} />}
            {section === 'baseline' && <BaselineSection />}
            {section === 'contact' && <div className="-mx-6 -my-5"><ContactContent /></div>}
          </div>
        </div>
      </div>

      {/* Logout confirm — separate overlay on top of settings */}
      {showLogoutConfirm && (
        <div className="fixed inset-0 bg-black/50 z-[60] flex items-center justify-center p-4">
          <div className="bg-white rounded-card shadow-modal w-full max-w-sm p-6 flex flex-col gap-5">
            <p className="text-pulse-black font-semibold text-base">
              {t('logoutConfirmTitle')}
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setShowLogoutConfirm(false)}
                className="flex-1 py-2.5 rounded-btn border border-pulse-divider text-sm font-medium text-pulse-dark-grey hover:bg-pulse-bg2 transition-colors"
              >
                {t('cancelLabel')}
              </button>
              <button
                onClick={handleSignOut}
                className="flex-1 py-2.5 rounded-btn bg-pulse-primary text-white text-sm font-semibold hover:bg-pulse-accent transition-colors"
              >
                {t('logoutText')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// ─── General ─────────────────────────────────────────────────────────────────

const LANGS = [
  { code: 'en', key: 'languageEN' },
  { code: 'es', key: 'languageES' },
]

function GeneralSection() {
  const { t, i18n } = useTranslation()
  const { theme, setTheme } = useThemeStore()

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <p className="text-xs font-semibold text-pulse-dark-grey uppercase tracking-wider">
          {t('settingsLanguage')}
        </p>
        <div className="flex flex-col gap-1.5">
          {LANGS.map((l) => (
            <button
              key={l.code}
              onClick={() => void i18n.changeLanguage(l.code)}
              className={`flex items-center justify-between px-4 py-2.5 rounded-lg border text-sm font-medium transition-colors ${
                i18n.language.startsWith(l.code)
                  ? 'border-pulse-primary bg-pulse-primary/5 text-pulse-primary'
                  : 'border-pulse-divider text-pulse-dark-grey hover:bg-pulse-divider/50'
              }`}
            >
              {t(l.key)}
              {i18n.language.startsWith(l.code) && <CheckIcon />}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-3">
        <p className="text-xs font-semibold text-pulse-dark-grey uppercase tracking-wider">
          {t('settingsTheme')}
        </p>
        <Toggle
          label={t('settingsDarkModeLabel')}
          value={theme === 'dark'}
          onChange={(v) => setTheme(v ? 'dark' : 'light')}
        />
      </div>
    </div>
  )
}

// ─── Tools ───────────────────────────────────────────────────────────────────

function ToolsSection({ onClose }: { onClose: () => void }) {
  const { t }    = useTranslation()
  const navigate = useNavigate()

  return (
    <div className="flex flex-col gap-3">
      <button
        type="button"
        onClick={() => { navigate('/home?editContexts=1'); onClose() }}
        className="w-full text-left px-4 py-3 rounded-xl border border-pulse-divider hover:bg-pulse-divider/50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pulse-primary"
      >
        <div className="flex items-start gap-2">
          <span className="flex h-5 items-center shrink-0"><LayoutIcon /></span>
          <div>
            <p className="text-sm font-medium text-pulse-black">{t('settingsEditHomeContextsTitle')}</p>
            <p className="text-xs text-pulse-grey mt-0.5">{t('settingsEditHomeContextsDesc')}</p>
          </div>
        </div>
      </button>
    </div>
  )
}

// ─── Baseline ────────────────────────────────────────────────────────────────

const BASELINE_VALIDITY_DAYS = 7
const POLL_INTERVAL_MS       = 3_000
const POLL_MAX_ATTEMPTS      = 17

function getValidityInfo(createdAt: string): { daysLeft: number; isExpired: boolean } {
  const expires  = new Date(createdAt).getTime() + BASELINE_VALIDITY_DAYS * 86_400_000
  const daysLeft = Math.ceil((expires - Date.now()) / 86_400_000)
  return { daysLeft, isExpired: daysLeft <= 0 }
}

type BaselineStatus = 'loading' | 'ok' | 'not_found' | 'error'

function BaselineSection() {
  const { t, i18n } = useTranslation()

  const [status,      setStatus]      = useState<BaselineStatus>('loading')
  const [createdAt,   setCreatedAt]   = useState<string | null>(null)
  const [captureOpen, setCaptureOpen] = useState(false)
  const [polling,     setPolling]     = useState(false)

  const createdAtRef        = useRef<string | null>(null)
  const pollTimerRef        = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pollAttemptsRef     = useRef(0)
  const captureSucceededRef = useRef(false)
  const [savedToast, setSavedToast] = useState(false)

  useEffect(() => {
    if (!savedToast) return
    const id = setTimeout(() => setSavedToast(false), 4000)
    return () => clearTimeout(id)
  }, [savedToast])

  function fetchInfo() {
    setStatus('loading')
    setCreatedAt(null)
    createdAtRef.current = null
    getBaselineStatus().then(result => {
      if (result === null)             setStatus('error')
      else if (result === 'NOT_FOUND') setStatus('not_found')
      else {
        setCreatedAt(result.createdAt)
        createdAtRef.current = result.createdAt
        setStatus('ok')
      }
    })
  }

  function startPolling(snapshotBefore: string | null) {
    setPolling(true)
    pollAttemptsRef.current = 0

    function attempt() {
      if (pollAttemptsRef.current >= POLL_MAX_ATTEMPTS) {
        setPolling(false)
        fetchInfo()
        return
      }
      pollAttemptsRef.current++
      getBaselineStatus().then(result => {
        if (result && result !== 'NOT_FOUND' && result.createdAt !== snapshotBefore) {
          setCreatedAt(result.createdAt)
          createdAtRef.current = result.createdAt
          setStatus('ok')
          setPolling(false)
        } else {
          pollTimerRef.current = setTimeout(attempt, POLL_INTERVAL_MS)
        }
      })
    }

    pollTimerRef.current = setTimeout(attempt, 2_000)
  }

  useEffect(() => {
    fetchInfo()
    // The post-capture poll is bounded (POLL_MAX_ATTEMPTS) and intentionally
    // survives closing Settings: each answer is broadcast by getBaselineStatus,
    // so the sidebar dot clears even if the modal was closed mid-poll.
  }, [])

  const validity = status === 'ok' && createdAt ? getValidityInfo(createdAt) : null

  return (
    <div className="flex flex-col gap-4">

      {/* Loading */}
      {status === 'loading' && !polling && (
        <div className="flex items-center justify-center py-10">
          <span className="w-6 h-6 border-2 border-pulse-primary border-t-transparent rounded-full animate-spin" />
        </div>
      )}

      {/* Polling */}
      {polling && (
        <div className="flex items-center gap-3 p-4 rounded-xl bg-blue-50 border border-blue-200">
          <span className="w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full animate-spin flex-shrink-0" />
          <p className="text-sm text-blue-700 font-medium">{t('baselineProcessing')}</p>
        </div>
      )}

      {/* Error */}
      {status === 'error' && !polling && (
        <StatePanel
          bare
          tone="error"
          title={t('baselineLoadError')}
          message={t('baselineLoadErrorBody')}
          actionLabel={t('retry')}
          onAction={fetchInfo}
        />
      )}

      {/* No baseline yet */}
      {status === 'not_found' && !polling && (
        <div className="flex flex-col items-center gap-2 py-4">
          <div className="w-12 h-12 rounded-full bg-pulse-divider/60 flex items-center justify-center mb-1">
            <BaselineNavIcon size={24} muted />
          </div>
          <p className="text-sm font-semibold text-pulse-black">{t('baselineNoData')}</p>
          <p className="text-xs text-pulse-grey text-center">{t('baselineDesc')}</p>
        </div>
      )}

      {/* Baseline found */}
      {status === 'ok' && createdAt && !polling && (
        <div className="flex flex-col gap-3">
          <div className="flex items-start gap-3 p-4 rounded-xl bg-pulse-divider/20 border border-pulse-divider">
            <div className="w-8 h-8 rounded-full bg-pulse-primary/10 flex items-center justify-center flex-shrink-0 mt-0.5">
              <CalendarIcon />
            </div>
            <div>
              <p className="text-xs text-pulse-grey uppercase tracking-wide font-medium mb-0.5">
                {t('baselineLastDate')}
              </p>
              <p className="text-sm font-bold text-pulse-black">
                {new Date(createdAt).toLocaleString(i18n.language, {
                  day: 'numeric', month: 'long', year: 'numeric',
                  hour: '2-digit', minute: '2-digit',
                })}
              </p>
            </div>
          </div>

          {validity && (
            <div className={`flex items-center gap-3 p-3 rounded-xl border ${
              validity.isExpired
                ? 'bg-red-50 border-red-200'
                : 'bg-green-50 border-green-200'
            }`}>
              <span className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${
                validity.isExpired ? 'bg-red-500' : 'bg-green-500'
              }`} />
              <p className={`text-sm font-semibold ${
                validity.isExpired ? 'text-red-600' : 'text-green-700'
              }`}>
                {validity.isExpired
                  ? t('baselineExpired')
                  : t('baselineValidityDays', { count: validity.daysLeft })}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Update button */}
      {!polling && status !== 'loading' && (
        <button
          onClick={() => { captureSucceededRef.current = false; setCaptureOpen(true) }}
          className="w-full btn-primary py-2.5 text-sm font-semibold mt-auto"
        >
          {t('baselineUpdateBtn')}
        </button>
      )}

      {captureOpen && (
        <BaselineCaptureModal
          onSuccess={() => { captureSucceededRef.current = true }}
          onClose={() => {
            const wasSuccess = captureSucceededRef.current
            captureSucceededRef.current = false
            setCaptureOpen(false)
            if (wasSuccess) {
              startPolling(createdAtRef.current)
              setSavedToast(true)
            }
          }}
        />
      )}

      {savedToast && createPortal(
        <div
          role="status"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[9999] flex items-center gap-2 rounded-full bg-pulse-black text-white px-5 py-2.5 text-sm font-semibold shadow-lg"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="text-pulse-pop-green">
            <polyline points="20 6 9 17 4 12" />
          </svg>
          {t('baselineSuccessMsg')}
        </div>,
        document.body,
      )}
    </div>
  )
}

// ─── Shared components ────────────────────────────────────────────────────────

function Toggle({ label, desc, value, onChange, disabled = false }: {
  label: string; desc?: string; value: boolean; onChange: (v: boolean) => void; disabled?: boolean
}) {
  return (
    <button
      onClick={() => { if (!disabled) onChange(!value) }}
      disabled={disabled}
      aria-disabled={disabled}
      className={`flex items-start gap-3 text-left w-full ${disabled ? 'opacity-60 cursor-not-allowed' : ''}`}
    >
      <span className={`w-10 h-6 rounded-full flex-shrink-0 mt-0.5 relative transition-colors ${value ? 'bg-pulse-primary' : 'bg-pulse-divider'}`}>
        <span className={`absolute top-1 w-4 h-4 rounded-full bg-white shadow transition-all ${value ? 'left-5' : 'left-1'}`} />
      </span>
      <div>
        <p className={`text-sm font-medium ${value ? 'text-pulse-black' : 'text-pulse-dark-grey'}`}>{label}</p>
        {desc && <p className="text-xs text-pulse-grey mt-0.5">{desc}</p>}
      </div>
    </button>
  )
}

// ─── Icons ────────────────────────────────────────────────────────────────────

function CloseIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
      <line x1="18" y1="6"  x2="6"  y2="18" />
      <line x1="6"  y1="6"  x2="18" y2="18" />
    </svg>
  )
}

function LayoutIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" />
      <rect x="14" y="14" width="7" height="7" rx="1" />
    </svg>
  )
}

function BaselineNavIcon({ size = 16, muted = false }: { size?: number; muted?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
      className={muted ? 'text-pulse-grey' : 'text-current'}>
      <circle cx="12" cy="12" r="10" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  )
}

function CalendarIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-pulse-primary">
      <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
    </svg>
  )
}

function WrenchIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
    </svg>
  )
}

function MailNavIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="2" y="4" width="20" height="16" rx="2" />
      <path d="M2 7l10 7 10-7" />
    </svg>
  )
}

function GlobeIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <line x1="2" y1="12" x2="22" y2="12" />
      <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
    </svg>
  )
}

function CheckIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  )
}

function LogoutIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" y1="12" x2="9" y2="12" />
    </svg>
  )
}
