import { useEffect, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { classifyMediaError } from '@neurologyca/capture'
import CameraCenter, { type FaceStatus } from '../../components/capture/CameraCenter'
import { releaseCamera, setStream } from '../../lib/capture/cameraControl'
import { listCaptureDevices, stopStream, type CaptureDevices, type DeviceOption } from './mediaDevices'

interface Props {
  onStart: () => void
  /** Chosen camera / microphone ids; '' = system default. CapturePage opens the capture with them. */
  cameraId: string
  micId: string
  onCameraChange: (id: string) => void
  onMicChange: (id: string) => void
  /** The language the person will speak in (transcription), declared here, never taken from the interface. */
  spokenLanguage: 'en' | 'es' | null
  onSpokenLanguageChange: (language: 'en' | 'es') => void
}

const SPEECH_ICON = <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />

// Short checklist next to the camera. The live face check (CameraCenter)
// already covers centering, distance and light, so these stay to a few words.
const TIPS = [
  { key: 'camera', icon: <><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" /><circle cx="12" cy="13" r="3" /></> },
  { key: 'face', icon: <><circle cx="12" cy="12" r="10" /><path d="M8 14s1.5 2 4 2 4-2 4-2" /><line x1="9" y1="9" x2="9.01" y2="9" /><line x1="15" y1="9" x2="15.01" y2="9" /></> },
  { key: 'light', icon: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2" /><path d="M12 20v2" /><path d="m4.93 4.93 1.41 1.41" /><path d="m17.66 17.66 1.41 1.41" /><path d="M2 12h2" /><path d="M20 12h2" /><path d="m6.34 17.66-1.41 1.41" /><path d="m19.07 4.93-1.41 1.41" /></> },
  { key: 'still', icon: <><circle cx="12" cy="5" r="2" /><path d="M12 7v6" /><path d="m8 21 4-8 4 8" /><path d="M7 10h10" /></> },
  { key: 'mic', icon: <><rect x="9" y="2" width="6" height="12" rx="3" /><path d="M19 10v1a7 7 0 0 1-14 0v-1" /><line x1="12" y1="18" x2="12" y2="22" /></> },
] as const

// First screen of a capture: live camera with the face/light check and the
// preliminary considerations. Start is enabled once the person is centered.
// The camera is released on unmount, before the SDK opens the webcam.
export default function CaptureCenterStep({ onStart, cameraId, micId, onCameraChange, onMicChange, spokenLanguage, onSpokenLanguageChange }: Props) {
  const { t } = useTranslation()
  const [faceStatus, setFaceStatus] = useState<FaceStatus>('loading')
  const [cameraError, setCameraError] = useState<string | null>(null)
  const [devices, setDevices] = useState<CaptureDevices>({ cameras: [], mics: [] })
  // The devices actually open when nothing was chosen, so the pickers show them.
  const [activeCameraId, setActiveCameraId] = useState('')
  const [activeMicId, setActiveMicId] = useState('')
  const centered = faceStatus === 'centered'

  useEffect(() => {
    let cancelled = false
    navigator.mediaDevices
      .getUserMedia({
        video: { width: 640, height: 480, frameRate: 30, ...(cameraId ? { deviceId: { exact: cameraId } } : {}) },
        audio: false,
      })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop())
          return
        }
        setCameraError(null)
        setActiveCameraId(stream.getVideoTracks()[0]?.getSettings().deviceId ?? '')
        // CameraCenter picks the stream up from cameraControl.
        setStream(stream)
      })
      .catch((e: unknown) => {
        if (cancelled) return
        // A remembered camera that is gone (unplugged, another computer): back to the default.
        if (cameraId) {
          onCameraChange('')
          return
        }
        setCameraError(t('engine2.errors.camera', { reason: t(`engine2.errors.cameraReason.${classifyMediaError(e) ?? 'unknown'}`) }))
      })
    return () => {
      cancelled = true
      releaseCamera()
    }
  }, [t, cameraId, onCameraChange])

  // Lists cameras and microphones. Microphones only show their ids once the
  // mic is allowed, so it is asked for here (released at once); the session
  // needs it anyway. A refusal only hides the microphone picker.
  useEffect(() => {
    let cancelled = false
    const refresh = () => {
      listCaptureDevices()
        .then((list) => {
          if (!cancelled) setDevices(list)
        })
        .catch(() => undefined)
    }
    navigator.mediaDevices
      ?.getUserMedia({ audio: true })
      .then((probe) => {
        if (!cancelled) setActiveMicId(probe.getAudioTracks()[0]?.getSettings().deviceId ?? '')
        stopStream(probe)
      })
      .catch(() => undefined)
      .finally(refresh)
    navigator.mediaDevices?.addEventListener?.('devicechange', refresh)
    return () => {
      cancelled = true
      navigator.mediaDevices?.removeEventListener?.('devicechange', refresh)
    }
  }, [])

  const ringClass = centered
    ? 'ring-pulse-pop-green'
    : faceStatus === 'loading'
      ? 'ring-transparent'
      : 'ring-pulse-negative'

  return (
    <section className="card w-full max-w-4xl p-5 md:p-6 grid gap-5 md:gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,24rem)] items-center">
      <div className="flex flex-col gap-3">
        <div className={`relative aspect-[4/3] w-full rounded-2xl overflow-hidden bg-pulse-black ring-4 transition-shadow duration-300 ${ringClass}`}>
          {/* Remounted per camera: it attaches the stream once. */}
          <CameraCenter key={cameraId || 'default'} onStatusChange={setFaceStatus} />
        </div>

        {(devices.cameras.length > 1 || devices.mics.length > 1) && (
          <div className="grid gap-2 sm:grid-cols-2">
            {devices.cameras.length > 1 && (
              <DeviceSelect
                id="capture-camera"
                label={t('engine2.capture.devices.camera')}
                options={devices.cameras}
                value={cameraId || activeCameraId}
                fallbackLabel={(n) => t('engine2.capture.devices.cameraN', { n })}
                onChange={onCameraChange}
                icon={TIPS[0].icon}
              />
            )}
            {devices.mics.length > 1 && (
              <DeviceSelect
                id="capture-mic"
                label={t('engine2.capture.devices.mic')}
                options={devices.mics}
                value={micId || activeMicId}
                fallbackLabel={(n) => t('engine2.capture.devices.micN', { n })}
                onChange={onMicChange}
                icon={TIPS[4].icon}
              />
            )}
          </div>
        )}

        <DeviceSelect
          id="capture-spoken-language"
          label={t('engine2.capture.spokenLanguage.label')}
          options={[
            { id: 'en', label: t('engine2.capture.spokenLanguage.en') },
            { id: 'es', label: t('engine2.capture.spokenLanguage.es') },
          ]}
          value={spokenLanguage ?? ''}
          placeholder={t('engine2.capture.spokenLanguage.choose')}
          fallbackLabel={() => ''}
          onChange={(id) => onSpokenLanguageChange(id === 'es' ? 'es' : 'en')}
          icon={SPEECH_ICON}
        />
      </div>

      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-2.5">
          <p className="text-xs font-semibold uppercase tracking-wider text-pulse-dark-grey">{t('instructionsConsiderationsTitle')}</p>
          <ul className="flex flex-col gap-2">
            {TIPS.map(({ key, icon }) => (
              <li key={key} className="flex items-center gap-2.5 rounded-xl bg-pulse-bg2 px-3 py-2.5 text-[0.8125rem] font-medium leading-snug text-pulse-black">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-pulse-primary/10 text-pulse-primary" aria-hidden="true">
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
                    strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
                    {icon}
                  </svg>
                </span>
                {t(`engine2.capture.tips.${key}`)}
              </li>
            ))}
          </ul>
        </div>

        <p className="text-xs text-pulse-dark-grey">{t('engine2.capture.keepTabOpen')}</p>

        {cameraError && (
          <p role="alert" className="text-sm text-pulse-error">
            {cameraError}
          </p>
        )}

        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={onStart}
            disabled={!centered || !spokenLanguage}
            aria-describedby={!centered ? 'capture-center-hint' : !spokenLanguage ? 'capture-language-hint' : undefined}
            className="group inline-flex w-full items-center justify-center gap-2 rounded-full bg-pulse-primary px-6 py-3 text-sm font-semibold text-white shadow-card transition-all duration-200 hover:bg-pulse-accent hover:shadow-card-hover active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pulse-primary focus-visible:ring-offset-2"
          >
            {t('engine2.capture.start')}
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"
              strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 transition-transform duration-200 group-enabled:group-hover:translate-x-0.5" aria-hidden="true">
              <path d="M5 12h14" /><path d="m13 6 6 6-6 6" />
            </svg>
          </button>
          {centered && !spokenLanguage && (
            <p id="capture-language-hint" className="text-xs text-pulse-dark-grey text-center">
              {t('engine2.capture.spokenLanguage.required')}
            </p>
          )}
          {!centered && (
            // Visible feedback is the camera's own status label; this stays for screen readers.
            <p id="capture-center-hint" className="sr-only">
              {t('centerUserNextStepTooltip')}
            </p>
          )}
        </div>
      </div>
    </section>
  )
}

interface DeviceSelectProps {
  id: string
  label: string
  options: DeviceOption[]
  value: string
  fallbackLabel: (n: number) => string
  onChange: (id: string) => void
  icon: ReactNode
  /** Shown (and not selectable) while nothing is chosen. */
  placeholder?: string
}

// A native <select> (keyboard and screen-reader friendly) styled as a pill field.
function DeviceSelect({ id, label, options, value, fallbackLabel, onChange, icon, placeholder }: DeviceSelectProps) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <label htmlFor={id} className="text-xs font-semibold uppercase tracking-wider text-pulse-dark-grey">
        {label}
      </label>
      <div className="relative">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
          strokeLinecap="round" strokeLinejoin="round" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-pulse-primary" aria-hidden="true">
          {icon}
        </svg>
        <select
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="input-field w-full appearance-none truncate rounded-xl py-2 pl-9 pr-9 text-sm"
        >
          {placeholder && (
            <option value="" disabled>
              {placeholder}
            </option>
          )}
          {options.map((o, i) => (
            <option key={o.id} value={o.id}>
              {o.label || fallbackLabel(i + 1)}
            </option>
          ))}
        </select>
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
          strokeLinecap="round" strokeLinejoin="round" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-pulse-grey" aria-hidden="true">
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </div>
    </div>
  )
}
