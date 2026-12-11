import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import type { HciMeans } from '@neurologyca/capture'
import CircumplexScatter from '../components/results/CircumplexScatter'
import HciPlayback from '../engine2/components/HciPlayback'
import IndicatorGroups from '../engine2/components/IndicatorGroups'
import RichText from '../engine2/components/RichText'
import { createPlaybackSync } from '../engine2/results/playbackSync'
import StatePanel from '../components/StatePanel'
import { IndicatorCard, InsightHero, InterpretationCard, ResultsSkeleton, Reveal, SectionHeading, DeferredMount } from '../engine2/components/ResultsBlocks'
import { getReadClient, pairKey } from '../engine2/resultsClient'
import { askInterpretation, knownFinalOutcome, rememberFinalOutcome, type InterpretationOutcome } from '../engine2/results/askInterpretation'
import { SessionResultsStore } from '../lib/results/sessionResultsStore'
import { backendClient } from '../engine2/backendClient'
import type { HistoryItem } from '../engine2/backendTypes'
import { deriveLocale, formatSessionDate, formatSessionTime } from '../lib/format'
import {
  displayIndicator,
  groupByQuestion,
  isWellnessContext,
  meansOverSteps,
  PUBLIC_HCIS,
  readInterpretationExtras,
  readSpeech,
  stepOrders,
  type InterpretationExtras,
} from '../engine2/results/resultsView'
import {
  DONUT_HCIS,
  TIMELINE_HCIS,
  buildHciTimeline,
  normalizeEngine2RawResults,
  readInterpretation,
  type Interpretation,
} from '../engine2/results/normalizeResults'

interface Loaded {
  hcis: HciMeans
  raw: unknown
}

// The interpretation, asked after the indicators are on screen.
type InterpretationView =
  | { state: 'asking' }
  | { state: 'ready'; interpretation: Interpretation; extras: InterpretationExtras }
  | Exclude<InterpretationOutcome, { state: 'ready' }>
  // Known to be degraded from an earlier visit: not asked again on its own,
  // because Engine regenerates (and bills) a degraded one on every ask.
  | { state: 'degraded-known' }

const RESULTS_ATTEMPTS = 6
const RESULTS_RETRY_MS = 5_000

// Results of one Engine 2.0 capture, read through the backend's proxy by its
// pair (userProtocolId, protocolMechanicId). The interpretation is Engine's
// cached one: asking again costs nothing (from_cache), unlike reAnalyze.
export default function Results2Page() {
  const { t, i18n } = useTranslation()
  const reduceMotion = useReducedMotion()
  const { userProtocolId = '', protocolMechanicId = '' } = useParams()
  // CapturePage passes { interpreted: false } for Measurement (no analyze() at
  // all) and the protocol name (Wellness shows the crisis help).
  const navState = useLocation().state as { interpreted?: boolean; contextId?: string } | null
  const navInterpreted = navState?.interpreted
  const [contextId, setContextId] = useState<string | null>(navState?.contextId ?? null)
  const [data, setData] = useState<Loaded | null>(null)
  const [interpView, setInterpView] = useState<InterpretationView>({ state: 'asking' })
  // Bumped by "Ask for the interpretation again" (still interpreting, or a failed read).
  const [interpAttempt, setInterpAttempt] = useState(0)
  // Set by "Generate it again" on a degraded interpretation: the next ask
  // goes to Engine even though the pair is known to be degraded.
  const regenerateRef = useRef(false)
  const [error, setError] = useState<string | null>(null)
  // Bumped by the "Try again" button: a transient Engine outage (502 through
  // the proxy) should not force a page reload.
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    setError(null)
    const client = getReadClient()

    async function load() {
      let results: Awaited<ReturnType<typeof client.retrieveResults>> | null = null
      for (let attempt = 0; attempt < RESULTS_ATTEMPTS && !cancelled; attempt++) {
        try {
          results = await client.retrieveResults(userProtocolId, protocolMechanicId)
          if (results.frameCount > 0) break
        } catch (e) {
          if (attempt === RESULTS_ATTEMPTS - 1) throw e
        }
        await new Promise((r) => setTimeout(r, RESULTS_RETRY_MS))
      }
      if (!results) throw new Error('no results')
      // The indicators first: the interpretation can take minutes.
      if (!cancelled) setData({ hcis: results.hcis, raw: results.raw })
    }

    load().catch((e: unknown) => {
      console.error('[results]', e)
      if (!cancelled) setError(t('engine2.errors.resultsFailed'))
    })
    return () => {
      cancelled = true
    }
  }, [userProtocolId, protocolMechanicId, t, attempt])

  const loaded = data !== null
  useEffect(() => {
    if (!loaded) return
    let cancelled = false
    const pair = pairKey(userProtocolId, protocolMechanicId)
    // Measurement, or a pair already known to be failed, degraded or never
    // interpreted: asking again is useless, and a failed or degraded one is
    // regenerated and billed. A degraded one is asked again only when the
    // person presses "Generate it again".
    const known = navInterpreted === false ? 'not-interpreted' : knownFinalOutcome(pair)
    const regenerate = regenerateRef.current && known === 'degraded'
    regenerateRef.current = false
    if (known && !regenerate) {
      setInterpView(known === 'degraded' ? { state: 'degraded-known' } : { state: known })
      return
    }
    setInterpView({ state: 'asking' })
    void askInterpretation(() => getReadClient().analyze(userProtocolId, protocolMechanicId), { isCancelled: () => cancelled }).then((outcome) => {
      if (cancelled) return
      rememberFinalOutcome(pair, outcome)
      if (outcome.state === 'error') console.warn('[results] analyze failed', outcome.error)
      setInterpView(
        outcome.state === 'ready'
          ? {
              state: 'ready',
              interpretation: readInterpretation(outcome.answer.raw, outcome.answer.interpretation),
              extras: readInterpretationExtras(outcome.answer.raw),
            }
          : outcome,
      )
    })
    return () => {
      cancelled = true
    }
  }, [loaded, userProtocolId, protocolMechanicId, navInterpreted, interpAttempt])

  // The session's history row gives the header (protocol name, date, time) and,
  // when opened from the history or a link (no navigation state), the context
  // (the backend adds it from Engine's catalogue).
  const [session, setSession] = useState<HistoryItem | null>(null)
  useEffect(() => {
    let cancelled = false
    backendClient
      .history()
      .then((items) => {
        const item = items.find((h) => h.userProtocolId === userProtocolId)
        if (cancelled || !item) return
        setSession(item)
        setContextId((prev) => prev ?? item.contextId)
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [userProtocolId])
  const locale = deriveLocale(i18n.language)
  const sessionDate = session ? new Date(session.createdAt) : null

  const store = useMemo(() => (data ? SessionResultsStore.fromNormalized(normalizeEngine2RawResults(data.raw)) : null), [data])
  // One channel per page: play/pause/seek in the timeline and the circumplex animation drive each other.
  const playbackSync = useMemo(() => createPlaybackSync(), [])
  const circumplex = useMemo(() => store?.buildCircumplexPoints({ preferValenceArousal: true }) ?? [], [store])
  const extras = interpView.state === 'ready' ? interpView.extras : null
  // The context's relevant indicators (selected_ehcis, whole session) first,
  // in place of the six fixed ones; without them, the fixed ones that arrived.
  // A protocol never interpreted (Measurement) shows every public indicator
  // that arrived: it measures without interpretation, so nothing narrows it.
  const relevant = useMemo(() => extras?.relevant ?? [], [extras])
  const notInterpreted = interpView.state === 'not-interpreted'
  const donuts = useMemo(() => {
    if (!data) return []
    const picked = notInterpreted
      ? PUBLIC_HCIS.filter((h) => typeof data.hcis[h.key] === 'number').map((h) => ({ key: h.key, value: data.hcis[h.key] }))
      : relevant.length > 0
        ? relevant
        : DONUT_HCIS.filter((k) => typeof data.hcis[k] === 'number').map((k) => ({ key: k as string, value: data.hcis[k] }))
    // Each circle is the mean of the frames its timeline curve draws (every step),
    // so circle and curve always agree. A key no frame carries keeps its session value.
    const frameMeans = new Map(meansOverSteps(data.raw, stepOrders(data.raw), picked.map((d) => d.key)).map((m) => [m.key, m.value]))
    return picked.map((d) => ({ key: d.key, value: frameMeans.get(d.key) ?? d.value }))
  }, [data, relevant, notInterpreted])
  // The timeline draws the same indicators as the circles. Only when none of
  // them comes frame by frame does it fall back to the basic emotions (labelled so).
  const timelineView = useMemo(() => {
    if (!data) return null
    // valence runs -100..100: off the timeline's 0..100 axis (the circumplex shows it).
    const keys = donuts.map((d) => d.key).filter((k) => k !== 'valence')
    const shared = buildHciTimeline(data.raw, keys)
    if (shared && Object.keys(shared.series).length > 0) return { timeline: shared, keys, fallback: false }
    const basic = buildHciTimeline(data.raw, TIMELINE_HCIS)
    return basic ? { timeline: basic, keys: TIMELINE_HCIS as readonly string[], fallback: true } : null
  }, [data, donuts])
  const timeline = timelineView?.timeline ?? null
  // Results per question: structured_data.pairs, else /results speech (both Preview).
  const questions = useMemo(() => {
    if (!data) return []
    return groupByQuestion({ pairs: extras?.pairs ?? [], speech: readSpeech(data.raw), orders: stepOrders(data.raw) })
  }, [data, extras])
  const questionKeys = useMemo(() => donuts.map((d) => d.key), [donuts])
  const wellness = isWellnessContext(contextId)

  const interp = interpView.state === 'ready' ? interpView.interpretation : null
  const hasInterpretation = !!interp && (!!interp.headline || !!interp.insight || interp.sections.length > 0 || !!interp.text)
  const view: 'error' | 'loading' | 'content' = error ? 'error' : data ? 'content' : 'loading'
  const fade = reduceMotion
    ? { initial: false as const, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0 } }
    : { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.2 } }

  return (
    <div className="bg-pulse-bg min-h-full px-4 md:px-6 py-8 md:py-12">
      <div className="max-w-6xl mx-auto w-full flex flex-col gap-8">
        <motion.header
          className="flex flex-wrap items-center justify-between gap-4 border-0"
          initial={reduceMotion ? false : { opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={reduceMotion ? { duration: 0 } : { duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        >
          {session && sessionDate ? (
            <div className="flex items-center gap-4 min-w-0">
              <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-lg bg-pulse-bg2 text-pulse-primary" aria-hidden="true">
                <span className="text-xs font-semibold uppercase leading-none">{sessionDate.toLocaleDateString(locale, { month: 'short' })}</span>
                <span className="text-xl font-bold leading-tight tabular-nums">{sessionDate.getDate()}</span>
              </div>
              <div className="flex flex-col gap-1 min-w-0">
                <h1 className="heading-page break-words">{session.protocol.name}</h1>
                <p className="text-sm text-pulse-dark-grey tabular-nums">
                  {formatSessionDate(sessionDate, locale)} · {formatSessionTime(sessionDate, locale)}
                </p>
              </div>
            </div>
          ) : (
            <h1 className="heading-page">{t('engine2.results.title')}</h1>
          )}
          <Link
            to="/sessions"
            className="group inline-flex items-center gap-2 rounded-full border border-pulse-divider bg-white px-4 py-2 text-sm font-semibold text-pulse-black transition-colors hover:border-pulse-primary hover:text-pulse-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pulse-primary"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4 transition-transform group-hover:-translate-x-0.5 motion-reduce:transition-none" aria-hidden="true">
              <path d="M15 18l-6-6 6-6" />
            </svg>
            {t('engine2.results.back')}
          </Link>
        </motion.header>

        <AnimatePresence mode="wait" initial={false}>
          {view === 'error' && (
            <motion.div key="error" {...fade}>
              <StatePanel
                tone="error"
                title={t('engine2.results.errorTitle')}
                message={error ?? undefined}
                actionLabel={t('engine2.results.retry')}
                onAction={() => setAttempt((n) => n + 1)}
              />
            </motion.div>
          )}

          {view === 'loading' && (
            <motion.div key="loading" {...fade}>
              <ResultsSkeleton />
            </motion.div>
          )}

          {view === 'content' && data && (
            <motion.div key="content" {...fade} className="flex flex-col gap-8">
              {interp && (interp.headline || interp.insight) && <InsightHero headline={interp.headline} insight={interp.insight} />}

              {donuts.length > 0 && (
                <section aria-labelledby="results-indicators" className="flex flex-col gap-4">
                  <SectionHeading
                    id="results-indicators"
                    title={t('engine2.results.indicators')}
                    meta={relevant.length > 0 ? t('engine2.results.relevantMeta') : t('engine2.results.indicatorsMeta')}
                  />
                  {notInterpreted ? (
                    // Measurement shows every public indicator: grouped, each group collapsible.
                    <IndicatorGroups indicators={donuts} />
                  ) : (
                    <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                      {donuts.map((d, i) => {
                        const shown = displayIndicator(d.key, d.value)
                        // Stagger per row (6 columns), not per card: 41 cards would wait ~3 s.
                        return <IndicatorCard key={d.key} hciKey={d.key} value={shown.value} unit={shown.unit} index={i % 6} />
                      })}
                    </ul>
                  )}
                  {donuts.some((d) => d.key === 'Attention') && (
                    <p className="text-xs text-pulse-dark-grey">{t('engine2.results.attentionNote')}</p>
                  )}
                </section>
              )}

              <section aria-labelledby="results-interpretation" className="flex flex-col gap-4">
                <SectionHeading id="results-interpretation" title={t('engine2.results.interpretation')} />
                {extras && (extras.primaryEmotion || extras.audienceApplied !== undefined) && (
                  <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-pulse-dark-grey">
                    {extras.primaryEmotion && (
                      <span>
                        {t('engine2.results.primaryEmotion')} <strong className="font-semibold text-pulse-black">{extras.primaryEmotion}</strong>
                      </span>
                    )}
                    {extras.audienceApplied !== undefined && (
                      <span>
                        {extras.audienceApplied
                          ? t('engine2.results.readingFor', { audience: extras.audienceApplied })
                          : t('engine2.results.defaultReading')}
                      </span>
                    )}
                  </p>
                )}
                {interp?.status === 'degraded' && (
                  <p role="status" className="rounded-card border border-pulse-divider bg-white px-5 py-3 text-sm text-pulse-dark-grey">
                    {t('engine2.results.degradedNotice')}
                  </p>
                )}
                {interpView.state === 'asking' ? (
                  <Reveal>
                    <div role="status" className="flex items-center justify-center gap-3 rounded-card border border-dashed border-pulse-divider bg-white px-5 py-6 text-sm text-pulse-dark-grey">
                      <span className="h-4 w-4 shrink-0 rounded-full border-2 border-pulse-primary border-t-transparent motion-safe:animate-spin" aria-hidden="true" />
                      {t('engine2.results.interpreting')}
                    </div>
                  </Reveal>
                ) : !hasInterpretation ? (
                  <Reveal>
                    <div className="flex flex-col items-center gap-3 rounded-card border border-dashed border-pulse-divider bg-white px-5 py-6 text-sm text-pulse-dark-grey text-center">
                      <p>
                        {interpView.state === 'interpreting'
                          ? t('engine2.results.stillInterpreting')
                          : interpView.state === 'not-interpreted'
                            ? t('engine2.results.notInterpreted')
                            : interpView.state === 'failed'
                              ? t('engine2.results.interpretationFailed')
                              : interpView.state === 'degraded-known'
                                ? t('engine2.results.degradedKnown')
                                : t('engine2.results.noInterpretation')}
                      </p>
                      {interpView.state === 'degraded-known' && (
                        <button
                          type="button"
                          onClick={() => {
                            regenerateRef.current = true
                            setInterpAttempt((n) => n + 1)
                          }}
                          className="rounded-full border border-pulse-divider px-4 py-1.5 text-sm font-semibold text-pulse-black transition-colors hover:border-pulse-primary hover:text-pulse-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pulse-primary"
                        >
                          {t('engine2.results.regenerate')}
                        </button>
                      )}
                      {(interpView.state === 'interpreting' || interpView.state === 'error') && (
                        <button
                          type="button"
                          onClick={() => setInterpAttempt((n) => n + 1)}
                          className="rounded-full border border-pulse-divider px-4 py-1.5 text-sm font-semibold text-pulse-black transition-colors hover:border-pulse-primary hover:text-pulse-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pulse-primary"
                        >
                          {t('engine2.results.askAgain')}
                        </button>
                      )}
                    </div>
                  </Reveal>
                ) : interp && interp.sections.length > 0 ? (
                  <div className="grid md:grid-cols-2 gap-4">
                    {interp.sections.map((s, i) => (
                      <InterpretationCard key={s.key} section={s} index={i} />
                    ))}
                  </div>
                ) : (
                  interp?.text && (
                    <Reveal className="rounded-card border border-pulse-divider bg-white p-6 shadow-card">
                      <RichText text={interp.text} className="text-sm text-pulse-dark-grey leading-relaxed" />
                    </Reveal>
                  )
                )}
              </section>

              {questions.length > 0 && (
                <section aria-labelledby="results-questions" className="flex flex-col gap-4">
                  <SectionHeading id="results-questions" title={t('engine2.results.byQuestion')} />
                  <Reveal>
                    <ol className="flex flex-col gap-3">
                      {questions.map((g) => {
                        const means = meansOverSteps(data.raw, g.steps.map((s) => s.order), questionKeys)
                        return (
                          <li key={g.n} className="rounded-card border border-pulse-divider bg-white p-5 shadow-card flex flex-col gap-3 min-w-0">
                            <p className="text-xs font-semibold uppercase tracking-wider text-pulse-grey">{t('engine2.results.questionN', { n: g.n })}</p>
                            <p className="text-base font-semibold text-pulse-black">
                              {g.questionText ?? t('engine2.results.stepsLabel', { steps: g.steps.map((s) => s.order).join(', ') })}
                            </p>
                            <div className="flex flex-col gap-1">
                              <p className="text-xs font-semibold text-pulse-dark-grey">{t('engine2.results.whatYouSaid')}</p>
                              <p className="text-sm text-pulse-dark-grey leading-relaxed [overflow-wrap:anywhere]">{g.transcript ??t('engine2.results.noTranscript')}</p>
                            </div>
                            {means.length > 0 && (
                              <ul className="flex flex-wrap gap-2" aria-label={t('engine2.results.questionMeans')}>
                                {means.map((m) => {
                                  const shown = displayIndicator(m.key, m.value)
                                  return (
                                    <li key={m.key} className="rounded-full bg-pulse-bg2 px-3 py-1 text-xs font-medium text-pulse-black tabular-nums">
                                      {t(`engine2.results.hci.${m.key}`, { defaultValue: m.key.replace(/_/g, ' ') })}: {Math.round(shown.value)}
                                      {shown.unit ?? ''}
                                    </li>
                                  )
                                })}
                              </ul>
                            )}
                          </li>
                        )
                      })}
                    </ol>
                  </Reveal>
                </section>
              )}

              {timeline && (
                <section aria-labelledby="results-timeline" className="flex flex-col gap-4">
                  <SectionHeading
                    id="results-timeline"
                    title={t('engine2.results.timeline')}
                    meta={timelineView?.fallback ? t('engine2.results.timelineFallbackMeta') : undefined}
                  />
                  <Reveal className="rounded-card border border-pulse-divider bg-white p-4 md:p-6 shadow-card">
                    <DeferredMount placeholderClassName="h-96">
                      <HciPlayback timeline={timeline} keys={timelineView?.keys ?? TIMELINE_HCIS} sync={playbackSync} />
                    </DeferredMount>
                  </Reveal>
                </section>
              )}

              {circumplex.length > 0 && (
                <section aria-labelledby="results-map" className="flex flex-col gap-4">
                  <SectionHeading id="results-map" title={t('engine2.results.emotionalMap')} />
                  <Reveal className="rounded-card border border-pulse-divider bg-white p-4 md:p-6 shadow-card">
                    <DeferredMount placeholderClassName="h-96">
                      <CircumplexScatter framePoints={circumplex} dValence={null} intensity={null} sync={playbackSync} />
                    </DeferredMount>
                  </Reveal>
                </section>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Responsible use (DevLab): always visible, and in Wellness the crisis help too. */}
        <aside className="flex flex-col gap-2 rounded-card border border-pulse-divider bg-white px-5 py-4 text-xs text-pulse-dark-grey leading-relaxed">
          <p>{t('engine2.results.responsibleUse')}</p>
          {wellness && (
            <p role="note">
              {t('engine2.crisisHelp')}
            </p>
          )}
        </aside>

      </div>
    </div>
  )
}
