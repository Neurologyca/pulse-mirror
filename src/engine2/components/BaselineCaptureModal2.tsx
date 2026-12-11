import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { classifyMediaError } from '@neurologyca/capture'
import { ensureEngineUserId } from '../baseline'
import { getReadClient } from '../resultsClient'
import CameraCenter, { type FaceStatus } from '../../components/capture/CameraCenter'
import { releaseCamera, setStream } from '../../lib/capture/cameraControl'
import { openCaptureStream, stopStream } from '../capture/mediaDevices'
import { useCaptureDevicesStore } from '../../store/captureDevicesStore'

interface Props {
  onClose: () => void
  onSuccess?: () => void
}

type Phase = 'ready' | 'capturing' | 'success' | 'error'

const DURATION_MS = 10_000

// Engine 2.0 calibration: a 10-second capture of the person's face with the
// SDK's captureBaseline. A baseline belongs to the person, not to a protocol,
// and can always be redone.
export default function BaselineCaptureModal2({ onClose, onSuccess }: Props) {
  const { t } = useTranslation()
  const [phase, setPhase] = useState<Phase>('ready')
  const [remaining, setRemaining] = useState(DURATION_MS / 1000)
  const [error, setError] = useState<string | null>(null)
  const previewRef = useRef<HTMLDivElement | null>(null)
  const timerRef = useRef<number | null>(null)
  // Before Start: live camera with the face/light check (CameraCenter).
  // Start is enabled once the person
  // is centered; the camera is released right before the SDK opens the webcam.
  const [previewError, setPreviewError] = useState<string | null>(null)
  const [faceStatus, setFaceStatus] = useState<FaceStatus>('loading')
  const positioning = phase === 'ready' || phase === 'error'
  // The camera chosen on the capture check screen: baseline and measurement
  // must come from the same source (DevLab). '' = the system default.
  const cameraId = useCaptureDevicesStore((s) => s.cameraId)

  useEffect(() => () => {
    if (timerRef.current !== null) window.clearInterval(timerRef.current)
  }, [])

  useEffect(() => {
    if (!positioning) return
    let cancelled = false
    setPreviewError(null)
    setFaceStatus('loading')
    navigator.mediaDevices
      .getUserMedia({ video: { width: 640, height: 480, frameRate: 30, ...(cameraId ? { deviceId: cameraId } : {}) }, audio: false })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop())
          return
        }
        // CameraCenter picks the stream up from cameraControl.
        setStream(stream)
      })
      .catch((e: unknown) => {
        if (cancelled) return
        const media = classifyMediaError(e)
        setPreviewError(t('engine2.errors.camera', { reason: t(`engine2.errors.cameraReason.${media ?? 'unknown'}`) }))
      })
    return () => {
      cancelled = true
      releaseCamera()
    }
  }, [positioning, t, cameraId])

  async function capture() {
    releaseCamera()
    setPhase('capturing')
    setError(null)
    setRemaining(DURATION_MS / 1000)
    let own: MediaStream | null = null
    try {
      const userId = await ensureEngineUserId()
      // The SDK never stops a caller's stream: stopped in finally.
      if (cameraId) own = await openCaptureStream({ cameraId, micId: '', audio: false }).catch(() => null)
      await getReadClient().captureBaseline({
        userId,
        source: own ? { type: 'stream', stream: own } : { type: 'webcam' },
        durationMs: DURATION_MS,
        onStarted: (video) => {
          video.muted = true
          video.playsInline = true
          video.className = 'w-full h-full object-cover -scale-x-100'
          previewRef.current?.replaceChildren(video)
          const started = Date.now()
          timerRef.current = window.setInterval(() => {
            setRemaining(Math.max(0, Math.ceil((DURATION_MS - (Date.now() - started)) / 1000)))
          }, 250)
        },
      })
      // Success closes the modal; the caller shows a toast.
      onSuccess?.()
      onClose()
    } catch (e) {
      console.error('[baseline]', e)
      const media = classifyMediaError(e)
      // BaselineIncompleteError (Engine missed packets) and network errors both
      // mean "repeat it"; only a camera problem has a more useful message.
      setError(media ? t('engine2.errors.camera', { reason: t(`engine2.errors.cameraReason.${media}`) }) : t('baselineErrorMsg'))
      setPhase('error')
    } finally {
      if (timerRef.current !== null) window.clearInterval(timerRef.current)
      timerRef.current = null
      stopStream(own)
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="baseline2-title"
      className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && phase !== 'capturing') onClose()
      }}
    >
      <div className="bg-white rounded-card shadow-modal w-full max-w-md flex flex-col gap-5 p-6">
        <div className="flex items-center justify-between">
          <h2 id="baseline2-title" className="font-bold text-pulse-black text-lg">
            {t('baselineCaptureTitle')}
          </h2>
          {phase !== 'capturing' && (
            <button
              type="button"
              onClick={onClose}
              aria-label={t('closeLabel')}
              className="text-pulse-grey hover:text-pulse-black p-1 rounded focus-visible:ring-2 focus-visible:ring-pulse-primary focus-visible:outline-none"
            >
              ✕
            </button>
          )}
        </div>

        {/* Instruction above the circle (2026-11-06). */}
        {phase === 'capturing' && (
          <p className="text-sm text-pulse-dark-grey text-center" role="status">
            {t('baselineInstruction')}
          </p>
        )}

        {positioning ? (
          <div className="relative aspect-[4/3] w-full rounded-card overflow-hidden bg-black">
            <CameraCenter onStatusChange={setFaceStatus} />
          </div>
        ) : (
          <div className="relative aspect-[4/3] w-full rounded-card overflow-hidden bg-white">
            {/* The SDK's camera feed stays mounted (it is what is captured) but
                hidden: the person only sees the circle to look at. */}
            <div ref={previewRef} className="absolute inset-0 opacity-0 pointer-events-none" aria-hidden="true" />
            {phase === 'capturing' && (
              <div className="absolute inset-0 flex items-center justify-center" aria-hidden="true">
                <div className="relative flex items-center justify-center w-40 h-40">
                  <svg width="160" height="160" viewBox="0 0 160 160" className="absolute inset-0 -rotate-90 text-pulse-primary">
                    <circle cx="80" cy="80" r="72" fill="none" stroke="currentColor" strokeOpacity="0.15" strokeWidth="6" />
                    <circle
                      cx="80"
                      cy="80"
                      r="72"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="6"
                      strokeDasharray={2 * Math.PI * 72}
                      strokeDashoffset={2 * Math.PI * 72 * (remaining / (DURATION_MS / 1000))}
                      strokeLinecap="round"
                      style={{ transition: 'stroke-dashoffset 0.9s linear' }}
                    />
                  </svg>
                  <div className="w-24 h-24 rounded-full bg-pulse-black shadow-lg" />
                </div>
              </div>
            )}
          </div>
        )}

        {phase === 'ready' && (
          <>
            <p className="text-sm text-pulse-dark-grey">{t('baselineCenterInstructionStart')}</p>
            {previewError && (
              <p role="alert" className="text-sm text-pulse-error">
                {previewError}
              </p>
            )}
            <button
              type="button"
              onClick={capture}
              disabled={faceStatus !== 'centered'}
              className="btn-primary py-2.5 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {t('engine2.capture.start')}
            </button>
          </>
        )}

        {phase === 'success' && (
          <>
            <p className="text-sm text-pulse-black text-center">{t('baselineSuccessMsg')}</p>
            <button type="button" onClick={onClose} className="btn-primary py-2.5">
              {t('closeLabel')}
            </button>
          </>
        )}

        {phase === 'error' && (
          <>
            <p role="alert" className="text-sm text-pulse-error text-center">
              {error}
            </p>
            <button
              type="button"
              onClick={capture}
              disabled={faceStatus !== 'centered'}
              className="btn-primary py-2.5 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {t('baselineRepeatBtn')}
            </button>
          </>
        )}
      </div>
    </div>
  )
}
