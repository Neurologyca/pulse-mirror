import { useCallback, useEffect, useRef, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import {
  classifyMediaError,
  createProtocolClient,
  defineTenantConfig,
  describeStep,
  guardUnload,
  keepScreenOn,
  type PlanStep,
  type ProtocolClientHandle,
  type ProtocolSessionHandle,
  type CaptureSource,
  type StepFacts,
  type StepTiming,
  type TranscribeConfig,
} from '@neurologyca/capture'
import CaptureStepView from '../engine2/capture/CaptureStepView'
import ProcessingSkeleton from '../engine2/capture/ProcessingSkeleton'
import CaptureCenterStep from '../engine2/capture/CaptureCenterStep'
import CaptureBaselineView from '../engine2/capture/CaptureBaselineView'
import CancelCaptureModal from '../engine2/capture/CancelCaptureModal'
import { ensureEngineUserId } from '../engine2/baseline'
import { releaseCamera } from '../lib/capture/cameraControl'
import { classifyStep, DEFAULT_STEP_CAP_MS, isUntimedStep, transcribeStepTypes, UNTIMED_STEP_MS, type StepKind } from '../engine2/capture/classifyStep'
import { stepPrompt, type StepPrompt } from '../engine2/capture/stepPrompt'
import { isWellnessContext } from '../engine2/results/resultsView'
import { fetchPlanSteps } from '../engine2/capture/planSteps'
import { needsCustomStream, openCaptureStream, stopStream } from '../engine2/capture/mediaDevices'
import { prewarmQuestions, speakQuestion, stopSpeaking } from '../engine2/capture/speech'
import type { EnrolResponse, PulseLanguage } from '../engine2/backendTypes'
import { useCaptureStore } from '../store/captureStore'
import { useCaptureDevicesStore } from '../store/captureDevicesStore'
import { backendClient, BackendError } from '../engine2/backendClient'
import { refreshPulseUser } from '../engine2/auth'
import { getReadClient } from '../engine2/resultsClient'
import { usePulseAuthStore } from '../store/pulseAuthStore'
import StatePanel from '../components/StatePanel'
import { logger } from '../utils/logger'

type Phase = 'center' | 'baseline' | 'starting' | 'step' | 'processing' | 'error'

// The calibration before the session, same length as the settings one.
const BASELINE_DURATION_MS = 10_000

interface CurrentStep {
  index: number
  facts: StepFacts
  kind: StepKind
  prompt: StepPrompt
  /** How long the catalogue wants a question on screen; null when it does not say. */
  presentationSeconds: number | null
}

// A question with neither presentationSeconds nor a maximum in the catalogue:
// read aloud (if the voice is unavailable it resolves at once), it stays on
// screen at least this long.
const QUESTION_READING_FLOOR_MS = 6_000

// The step's clock never cuts the voice mid-sentence; this only guards against
// a voice that never reports its end (Chrome speechSynthesis, a stalled TTS
// request): about 0.6 s per word plus a margin for fetching the audio.
function voiceGuardMs(text: string): number {
  const words = text.trim().split(/\s+/).length
  return 15_000 + words * 600
}

// The interface language, reduced to the two Pulse speaks. It is what the
// person reads: the questions (describeStep) and the interpretation
// (narrative.language, saved by the backend before enrol).
function interfaceLanguage(resolved: string | undefined): PulseLanguage {
  return resolved?.toLowerCase().startsWith('es') ? 'es' : 'en'
}

// spokenLang is the language the person declared they will speak in (center
// screen), never deduced from the interface: transcription forces it, and a
// wrong one comes back translated or empty. Without region (Whisper rejects "es-ES").
function buildClient(enrolment: EnrolResponse, spokenLang: PulseLanguage, transcribeSteps: string[], onFatal: (message: string) => void): ProtocolClientHandle {
  const tenant = defineTenantConfig({
    ...enrolment.tenant,
    // The backend's proxy: the browser never carries an Engine token.
    engineBaseUrl: '/engine',
    transcribe: transcribeSteps.length > 0 ? ({ language: spokenLang } as TranscribeConfig) : false,
    transcribeSteps: transcribeSteps.length > 0 ? transcribeSteps : undefined,
  })
  return createProtocolClient({
    tenant,
    onWarning: (w) => console.warn('[capture]', w.code, w.message),
    onError: (e) => {
      console.error('[capture]', e.code, e.message)
      // Recoverable errors (a dropped stream, an interpretation that comes
      // later) do not stop the capture; the outcome says what arrived.
      if (!e.recoverable && e.code !== 'E_INTERPRETATION_TIMEOUT') onFatal(`${e.code}: ${e.message}`)
    },
  })
}

interface CapturePageProps {
  /** Where cancelling (or opening without a protocol) leads. /demo passes itself. */
  exitTo?: string
  /** Where the results of a finished capture open. /demo keeps guests in its own results page. */
  resultsPath?: (enrolment: EnrolResponse) => string
}

const defaultResultsPath = (e: EnrolResponse) => `/results2/${e.userProtocolId}/${e.protocolMechanicId}`

export default function CapturePage({ exitTo = '/home', resultsPath = defaultResultsPath }: CapturePageProps = {}) {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const reduceMotion = useReducedMotion()
  const protocol = useCaptureStore((s) => s.protocol)
  const setEnrolment = useCaptureStore((s) => s.setEnrolment)
  // The protocol's context once enrolled (kit taxonomy), when the stored
  // protocol predates contextId.
  const enrolmentContextId = useCaptureStore((s) => s.enrolment?.tenant.taxonomy.contextId ?? null)
  const clearCapture = useCaptureStore((s) => s.clear)
  const user = usePulseAuthStore((s) => s.user)
  const lang = interfaceLanguage(i18n.resolvedLanguage ?? i18n.language)
  // Declared by the person on the center screen and remembered per browser;
  // null until they pick one (Start waits for it). Never the interface language.
  const spokenLang = useCaptureDevicesStore((s) => s.spokenLanguage)
  const setSpokenLang = useCaptureDevicesStore((s) => s.setSpokenLanguage)

  const [phase, setPhase] = useState<Phase>('center')
  const [error, setError] = useState<string | null>(null)
  // The plan could not be read before the capture: it still runs, but no
  // answer is transcribed. Said on screen, not swallowed.
  const [planWarning, setPlanWarning] = useState(false)
  const [current, setCurrent] = useState<CurrentStep | null>(null)
  const [total, setTotal] = useState(0)
  const [timing, setTiming] = useState<StepTiming | null>(null)
  const [speaking, setSpeaking] = useState(false)
  // Between the button press and the next step (step.end() in flight).
  const [finishing, setFinishing] = useState(false)
  // null until checked: unknown is treated as missing (calibrate).
  const [baselineMissing, setBaselineMissing] = useState<boolean | null>(null)
  const [baselineRemaining, setBaselineRemaining] = useState(BASELINE_DURATION_MS / 1000)
  const [baselineError, setBaselineError] = useState<string | null>(null)
  const baselinePreviewRef = useRef<HTMLDivElement>(null)
  // Devices picked on the center screen; '' = the system default (SDK webcam source).
  // Remembered per browser: the Settings baseline uses the same camera.
  const cameraId = useCaptureDevicesStore((s) => s.cameraId)
  const setCameraId = useCaptureDevicesStore((s) => s.setCameraId)
  const [micId, setMicId] = useState('')
  // A stream this page opened for a chosen device. The SDK does not stop a
  // caller's stream, so every exit path calls releaseOwnStream().
  const ownStreamRef = useRef<MediaStream | null>(null)
  const baselineTimerRef = useRef<number | null>(null)
  const [confirmingCancel, setConfirmingCancel] = useState(false)
  const closeCancelModal = useCallback(() => setConfirmingCancel(false), [])

  const planRef = useRef<PlanStep[] | null>(null)
  const clientRef = useRef<ProtocolClientHandle | null>(null)
  const sessionRef = useRef<ProtocolSessionHandle | null>(null)
  const previewRef = useRef<HTMLDivElement | null>(null)
  // Resolves the step being shown: a button (userFinish), the media ending
  // (forceFinish) or cancelling.
  const userFinishRef = useRef<(() => boolean) | null>(null)
  const forceFinishRef = useRef<(() => void) | null>(null)
  const stoppedRef = useRef(false)
  const cancelledRef = useRef(false)
  // A fatal SDK error halts the step loop; once stop() has started, Engine
  // already has the capture, so it is never aborted (DevLab: E_RESULTS_TIMEOUT
  // and E_INTERPRETATION_TIMEOUT are not a loss).
  const haltedRef = useRef(false)
  const stoppingRef = useRef(false)
  // Set before clearCapture() when this page navigates away itself. The
  // router runs navigations in a transition (v7_startTransition), so the
  // store update renders first with no protocol: without this flag the
  // fallback <Navigate to={exitTo}> would win over the results navigation.
  const leavingRef = useRef(false)

  // Baseline is recommended, never required: warn, do not block. A person who
  // never enrolled has no Engine user yet, so no baseline either.
  useEffect(() => {
    if (!user?.engineUserId) {
      setBaselineMissing(true)
      return
    }
    getReadClient()
      .getBaselineInfo(user.engineUserId)
      .then((info) => setBaselineMissing(!info || !info.isValid))
      .catch(() => undefined)
  }, [user?.engineUserId])

  // Leaving mid-capture releases the position in Engine.
  useEffect(() => {
    const releaseGuard = guardUnload(() => sessionRef.current !== null && !stoppedRef.current)
    return () => {
      releaseGuard()
      stopSpeaking()
      if (baselineTimerRef.current !== null) window.clearInterval(baselineTimerRef.current)
      if (sessionRef.current && !stoppedRef.current) void sessionRef.current.abort()
      stopStream(ownStreamRef.current)
      ownStreamRef.current = null
    }
  }, [])

  function releaseOwnStream() {
    stopStream(ownStreamRef.current)
    ownStreamRef.current = null
  }

  // The SDK source for the chosen devices: its own webcam source when the
  // defaults are fine, otherwise a stream opened here with the same audio setup.
  async function captureSource(audio: boolean): Promise<CaptureSource> {
    releaseOwnStream()
    if (!needsCustomStream(cameraId, micId, audio)) return { type: 'webcam' }
    const stream = await openCaptureStream({ cameraId, micId, audio })
    ownStreamRef.current = stream
    return { type: 'stream', stream }
  }

  const fail = useCallback(
    (message: string) => {
      haltedRef.current = true
      stopSpeaking()
      // Technical detail (e.g. E_UPLOAD_FAILED: packet 3 of step 2 failed 502) stays in the console.
      logger.error('[capture] session failed:', message)
      setError(t('engine2.errors.captureFailed'))
      setPhase('error')
      forceFinishRef.current?.()
    },
    [t],
  )

  async function runStep(session: ProtocolSessionHandle, step: PlanStep, facts: StepFacts, kind: StepKind, prompt: StepPrompt): Promise<void> {
    const mediaPid = facts.text?.mediaPid ?? facts.assets[0]?.mediaPid ?? null
    await session.step(step.order).start({ mediaPid })

    await new Promise<void>((resolve) => {
      let done = false
      // What is read aloud comes from stepPrompt: a question, or an answer
      // that is its own question (Wellness). An answer after a question keeps
      // that question on screen silently (it was read on its own step). Any
      // step that reads waits for the voice to finish before its clock can end
      // it (bounded by voiceGuardMs).
      const reads = prompt.readAloud && !!prompt.text
      let speechDone = !reads
      // A question passes on its own after presentationSeconds (the button
      // shows from minReached); without it, at its maximum (maxReached).
      const presentationMs = step.presentationSeconds !== null && step.presentationSeconds !== undefined ? step.presentationSeconds * 1000 : null
      let voiceOn = false
      const breathingMs =
        kind === 'breathing' ? facts.phases.reduce((a, p) => a + p.seconds * 1000, 0) * (facts.rounds ?? 1) : 0
      const capMs =
        facts.maxSeconds !== null
          ? null
          : kind === 'breathing' && breathingMs > 0
            ? breathingMs
            : isUntimedStep(facts, kind)
              ? UNTIMED_STEP_MS
              : DEFAULT_STEP_CAP_MS
      const readingFloorMs = Math.min(QUESTION_READING_FLOOR_MS, facts.maxSeconds !== null ? facts.maxSeconds * 1000 : QUESTION_READING_FLOOR_MS)

      const finish = () => {
        if (done) return
        done = true
        // The step stays on screen while step.end() is in flight: show it as
        // closing (spinner) instead of a clock frozen at 0.
        setFinishing(true)
        if (voiceOn) {
          voiceOn = false
          stopSpeaking()
          setSpeaking(false)
        }
        window.clearInterval(tick)
        userFinishRef.current = null
        forceFinishRef.current = null
        resolve()
      }
      // The person's button: only once the step's clock runs and its minimum
      // has passed. An untimed step (e.g. baseline_camera) has no button: it
      // runs its timer.
      userFinishRef.current = () => {
        if (isUntimedStep(facts, kind)) return false
        // Never while the question is still being read aloud.
        if (!speechDone) return false
        const now = session.stepTiming()
        if (now === null || now.minReached === false) return false
        finish()
        return true
      }
      forceFinishRef.current = finish

      let voiceStartedAt = 0
      const voiceGuard = reads && prompt.text ? voiceGuardMs(prompt.text) : 0

      const tick = window.setInterval(() => {
        const timing = session.stepTiming()
        setTiming(timing)
        const elapsed = timing?.elapsedMs ?? 0
        // The narration always ends before the step does; only a voice that
        // never reports its end is released by the guard.
        if (!speechDone && voiceStartedAt > 0 && Date.now() - voiceStartedAt >= voiceGuard) {
          speechDone = true
          setSpeaking(false)
        }
        if (!speechDone) return
        if (kind === 'question') {
          if (timing?.maxReached) {
            finish()
          } else if (presentationMs !== null) {
            if (elapsed >= presentationMs) finish()
          } else if (facts.maxSeconds === null && timing?.minReached !== false && elapsed >= readingFloorMs) {
            finish()
          }
          if (capMs !== null && elapsed >= capMs) finish()
          return
        }
        if (timing?.maxReached) finish()
        else if (capMs !== null && elapsed >= capMs) finish()
      }, 250)

      if (reads && prompt.text) {
        voiceOn = true
        voiceStartedAt = Date.now()
        setSpeaking(true)
        void speakQuestion(prompt.text, lang).then(() => {
          speechDone = true
          if (!voiceOn) return
          voiceOn = false
          setSpeaking(false)
        })
      }
    })

    if (!cancelledRef.current && !haltedRef.current) await session.step(step.order).end()
  }

  // From the center screen: calibrate first when the person has no valid
  // baseline (always for a guest, a new person), then the session.
  function beginCapture() {
    if (baselineMissing !== false) void runBaseline()
    else void start()
  }

  async function runBaseline() {
    // The center screen's camera must be free before the SDK opens the webcam.
    releaseCamera()
    setPhase('baseline')
    setBaselineError(null)
    setBaselineRemaining(BASELINE_DURATION_MS / 1000)
    try {
      const userId = await ensureEngineUserId()
      await getReadClient().captureBaseline({
        userId,
        source: await captureSource(false),
        durationMs: BASELINE_DURATION_MS,
        onStarted: (video) => {
          video.muted = true
          video.playsInline = true
          baselinePreviewRef.current?.replaceChildren(video)
          const started = Date.now()
          baselineTimerRef.current = window.setInterval(() => {
            setBaselineRemaining(Math.max(0, Math.ceil((BASELINE_DURATION_MS - (Date.now() - started)) / 1000)))
          }, 250)
        },
      })
    } catch (e) {
      console.error('[baseline]', e)
      const media = classifyMediaError(e)
      // Missed packets and network errors both mean "repeat it".
      setBaselineError(media ? t('engine2.errors.camera', { reason: t(`engine2.errors.cameraReason.${media}`) }) : t('baselineErrorMsg'))
      return
    } finally {
      if (baselineTimerRef.current !== null) window.clearInterval(baselineTimerRef.current)
      baselineTimerRef.current = null
      releaseOwnStream()
    }
    if (cancelledRef.current) return
    // Engine computes it in the background in a few seconds and applies it
    // whenever it exists: the session does not wait for it.
    setBaselineMissing(false)
    await start()
  }

  async function start() {
    if (!protocol) return
    setPhase('starting')
    setError(null)
    // The enrolment is created now, from the person's gesture: leaving the
    // ready screen before this point leaves nothing behind in Engine.
    let enrolment = useCaptureStore.getState().enrolment
    if (!enrolment) {
      // The interpretation's language follows the interface: saved on the
      // person (narrative.language) before the enrolment. A failure here does
      // not block the capture; the interpretation keeps the previous language.
      await backendClient.setLanguage(lang).catch((e: unknown) => console.warn('[capture] setLanguage failed', e))
      try {
        enrolment = await backendClient.enrol(protocol.pid)
      } catch (e) {
        const code = e instanceof BackendError ? e.code : ''
        setError(code === 'E_ENGINE_NOT_CONFIGURED' ? t('engine2.errors.engineNotConfigured') : t('engine2.errors.enrolFailed'))
        setPhase('error')
        return
      }
      setEnrolment(enrolment)
      void refreshPulseUser() // the backend may have just created the Engine user
    }
    const screen = await keepScreenOn().catch(() => null)
    try {
      let plan = planRef.current
      if (!plan) {
        plan = await fetchPlanSteps(enrolment.userProtocolId, enrolment.protocolMechanicId).catch((e: unknown) => {
          console.error('[capture] plan request failed: the session runs without transcription', e)
          setPlanWarning(true)
          return []
        })
        planRef.current = plan
      }
      prewarmQuestions(
        plan.map((_, i) => stepPrompt(plan, i, lang)).filter((p) => p.readAloud && p.text).map((p) => p.text!),
        lang,
      )
      // Only the answers: the plan's steps with expectsSpeech 'yes'.
      const transcribe = transcribeStepTypes(plan)
      // Start is only enabled with a declared language; the fallback never runs.
      const client = buildClient(enrolment, spokenLang ?? lang, transcribe, fail)
      clientRef.current = client

      const session = await client.captureProtocol({
        userProtocolId: enrolment.userProtocolId,
        protocolMechanicId: enrolment.protocolMechanicId,
        // Measurement is never interpreted: say so explicitly (DevLab pitfall
        // measurement-trigger-analysis). Goes to captureProtocol, never to
        // createProtocolClient, which refuses it.
        ...(enrolment.interpreted === false ? { triggerAnalysis: false as const } : {}),
        source: await captureSource(transcribe.length > 0),
        onStarted: (video) => {
          video.muted = true
          video.playsInline = true
          video.className = 'w-full h-full object-cover -scale-x-100'
          previewRef.current?.replaceChildren(video)
        },
      })
      sessionRef.current = session
      const steps = session.plan.steps
      setTotal(steps.length)

      for (let i = 0; i < steps.length; i++) {
        if (cancelledRef.current || haltedRef.current) break
        const facts = describeStep(steps[i], { lang })
        const kind = classifyStep(facts, steps[i])
        const prompt = stepPrompt(steps, i, lang)
        setCurrent({ index: i, facts, kind, prompt, presentationSeconds: steps[i].presentationSeconds ?? null })
        setTiming(null)
        setFinishing(false)
        setPhase('step')
        await runStep(session, steps[i], facts, kind, prompt)
      }
      if (cancelledRef.current) return
      if (haltedRef.current) {
        await session.abort().catch(() => undefined)
        stoppedRef.current = true
        return
      }

      setPhase('processing')
      stoppingRef.current = true
      await session.stop()
      stoppedRef.current = true
      leavingRef.current = true
      clearCapture()
      navigate(resultsPath(enrolment), { replace: true, state: { interpreted: enrolment.interpreted, contextId: enrolment.tenant.taxonomy.contextId } })
    } catch (e) {
      if (cancelledRef.current) return
      if (stoppingRef.current) {
        // Engine has the capture: its results can still be read later.
        stoppedRef.current = true
        leavingRef.current = true
        clearCapture()
        navigate(resultsPath(enrolment), { replace: true, state: { interpreted: enrolment.interpreted, contextId: enrolment.tenant.taxonomy.contextId } })
        return
      }
      const media = classifyMediaError(e)
      if (media) {
        setError(t('engine2.errors.camera', { reason: t(`engine2.errors.cameraReason.${media}`) }))
        setPhase('error')
      } else {
        fail(e instanceof Error ? e.message : String(e))
      }
      if (sessionRef.current && !stoppedRef.current) await sessionRef.current.abort().catch(() => undefined)
      stoppedRef.current = true
    } finally {
      screen?.release()
      releaseOwnStream()
    }
  }

  function cancel() {
    if (phase === 'step' || phase === 'starting') setConfirmingCancel(true)
    else void confirmCancel()
  }

  async function confirmCancel() {
    setConfirmingCancel(false)
    cancelledRef.current = true
    stopSpeaking()
    forceFinishRef.current?.()
    if (sessionRef.current && !stoppedRef.current) await sessionRef.current.abort().catch(() => undefined)
    stoppedRef.current = true
    releaseOwnStream()
    leavingRef.current = true
    clearCapture()
    navigate(exitTo, { replace: true })
  }

  if (!protocol) return leavingRef.current ? null : <Navigate to={exitTo} replace />

  const showStage = phase !== 'center' && phase !== 'baseline'
  const stageKey = phase === 'step' && current ? `step-${current.index}` : phase
  const stageMotion = reduceMotion
    ? { initial: false, animate: { opacity: 1 }, exit: { opacity: 0 } }
    : {
        initial: { opacity: 0, y: 10 },
        animate: { opacity: 1, y: 0, transition: { duration: 0.35, ease: STAGE_EASE } },
        exit: { opacity: 0, y: -6, transition: { duration: 0.15 } },
      }

  return (
    <main className="page-gradient min-h-screen flex flex-col items-center px-4 py-5 md:py-8 gap-5 md:gap-6">
      <header className="w-full max-w-4xl flex flex-col gap-4">
        <div className="flex items-center justify-between gap-4">
          <h1 className="heading-page !text-2xl md:!text-3xl min-w-0 break-words">{protocol.name}</h1>
          {/* No cancel while the calibration runs (captureBaseline cannot be aborted). */}
          {phase !== 'processing' && !(phase === 'baseline' && !baselineError) && (
            <button
              type="button"
              onClick={cancel}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-pulse-divider bg-white/70 px-3.5 py-1.5 text-sm font-medium text-pulse-dark-grey backdrop-blur transition-colors hover:border-pulse-error hover:text-pulse-error focus-visible:ring-2 focus-visible:ring-pulse-primary focus-visible:outline-none"
            >
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"
                strokeLinecap="round" strokeLinejoin="round" className="h-3.5 w-3.5" aria-hidden="true">
                <path d="M18 6 6 18" /><path d="m6 6 12 12" />
              </svg>
              {t('engine2.capture.cancel')}
            </button>
          )}
        </div>
        {planWarning && (phase === 'step' || phase === 'starting') && (
          <p role="alert" className="rounded-xl bg-white/70 px-4 py-2 text-xs font-medium text-pulse-error">
            {t('engine2.capture.planFailed')}
          </p>
        )}
        {total > 0 && (phase === 'step' || phase === 'processing') && (
          <StepProgress
            done={phase === 'processing' ? total : current?.index ?? 0}
            total={total}
            label={t('engine2.capture.stepOf', { current: Math.min(total, (current?.index ?? 0) + 1), total })}
          />
        )}
      </header>

      {phase === 'center' && (
        <CaptureCenterStep
          onStart={beginCapture}
          cameraId={cameraId}
          micId={micId}
          onCameraChange={setCameraId}
          onMicChange={setMicId}
          spokenLanguage={spokenLang}
          onSpokenLanguageChange={setSpokenLang}
        />
      )}

      {phase === 'baseline' && (
        <CaptureBaselineView
          previewRef={baselinePreviewRef}
          remainingSeconds={baselineRemaining}
          totalSeconds={BASELINE_DURATION_MS / 1000}
          error={baselineError}
          onRetry={() => void runBaseline()}
          onSkip={() => void start()}
        />
      )}

      <div className={`w-full max-w-4xl grid gap-4 md:gap-6 md:grid-cols-[minmax(0,1fr)_12rem] items-start ${showStage ? '' : 'hidden'}`}>
        <section className="card relative order-2 md:order-1 overflow-hidden p-6 md:p-10 min-h-[22rem] flex flex-col items-center justify-center">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={stageKey} {...stageMotion} className="w-full flex flex-col items-center justify-center gap-4">
              {phase === 'starting' && (
                <div className="flex flex-col items-center gap-4" role="status">
                  <span className="h-10 w-10 rounded-full border-[3px] border-pulse-primary border-t-transparent animate-spin" aria-hidden="true" />
                  <p className="text-sm font-medium text-pulse-dark-grey">{t('engine2.capture.starting')}</p>
                </div>
              )}

              {phase === 'step' && current && (
                <CaptureStepView
                  facts={current.facts}
                  kind={current.kind}
                  prompt={current.prompt}
                  presentationSeconds={current.presentationSeconds}
                  timing={timing}
                  speaking={speaking}
                  stepNumber={current.index + 1}
                  totalSteps={total}
                  finishing={finishing}
                  onFinish={() => {
                    if (!finishing && userFinishRef.current?.()) setFinishing(true)
                  }}
                  onMediaEnded={() => forceFinishRef.current?.()}
                />
              )}

              {phase === 'processing' && <ProcessingSkeleton />}

              {phase === 'error' && error && (
                <StatePanel
                  bare
                  tone="error"
                  title={t('engine2.sessions.errorTitle')}
                  message={error}
                  actionLabel={t('engine2.results.back')}
                  onAction={() => void cancel()}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </section>

        {/* The SDK mounts its <video> here (replaceChildren), so the badge is a sibling. */}
        <div className="relative order-1 md:order-2 aspect-[3/4] w-full max-w-[9rem] md:max-w-[12rem] mx-auto overflow-hidden rounded-2xl bg-pulse-black shadow-card ring-1 ring-pulse-divider">
          <div ref={previewRef} className="absolute inset-0" aria-hidden="true" />
          {(phase === 'step' || phase === 'starting') && (
            <span className="absolute left-2 top-2 inline-flex items-center gap-1.5 rounded-full bg-black/50 px-2 py-0.5 text-[0.625rem] font-semibold uppercase tracking-wider text-white backdrop-blur-sm">
              <span className="h-1.5 w-1.5 rounded-full bg-pulse-error motion-safe:animate-pulse" aria-hidden="true" />
              {t('engine2.capture.recording')}
            </span>
          )}
        </div>
      </div>

      {/* Wellness: a way to get help in a crisis (DevLab, contexts/wellness). Kept
          in the footer, muted: at the top it read as alarming. Hidden while the
          baseline is measuring (it distracts from the fixation point); it is back
          on a baseline error, the questions and the results. */}
      {isWellnessContext(protocol.contextId ?? enrolmentContextId) && !(phase === 'baseline' && !baselineError) && (
        <footer className="w-full max-w-4xl mt-auto pt-2">
          <p role="note" className="text-center text-xs text-pulse-dark-grey leading-relaxed">
            {t('engine2.crisisHelp')}
          </p>
        </footer>
      )}

      {confirmingCancel && (phase === 'step' || phase === 'starting') && (
        <CancelCaptureModal onKeep={closeCancelModal} onConfirm={() => void confirmCancel()} />
      )}
    </main>
  )
}

const STAGE_EASE = [0.22, 1, 0.36, 1] as const

// Segmented progress across the plan's steps: finished, current, pending.
function StepProgress({ done, total, label }: { done: number; total: number; label: string }) {
  return (
    <div
      className="flex w-full items-center gap-1.5"
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={done}
      aria-label={label}
    >
      {Array.from({ length: total }).map((_, i) => (
        <div key={i} className="h-1.5 flex-1 overflow-hidden rounded-full bg-pulse-divider">
          <div
            className={`h-full rounded-full transition-all duration-500 ease-out ${
              i < done ? 'w-full bg-pulse-primary' : i === done ? 'w-1/2 bg-pulse-primary/60' : 'w-0 bg-pulse-primary'
            }`}
          />
        </div>
      ))}
    </div>
  )
}
