import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { backendClient } from '../engine2/backendClient'
import type { HistoryItem, ProtocolCard } from '../engine2/backendTypes'
import StatePanel from '../components/StatePanel'
import { deriveLocale, formatSessionDate, formatSessionTime } from '../lib/format'
import {
  EMPTY_FILTERS, NO_CONTEXT, contextOptions, filterSessions, hasActiveFilters, type SessionFilters,
} from '../engine2/sessionFilters'

type Status = 'loading' | 'error' | 'ready'

const EASE = [0.22, 1, 0.36, 1] as const

// The user's Engine 2.0 sessions: one row per enrolment the backend created,
// newest first. Each opens its results by the pair (userProtocolId, protocolMechanicId).
// Exactly one state is visible at a time: loading, error, empty or the list.
export default function SessionsPage() {
  const { t, i18n } = useTranslation()
  const navigate    = useNavigate()
  const reduceMotion = useReducedMotion()

  const [status,   setStatus]   = useState<Status>('loading')
  const [sessions, setSessions] = useState<HistoryItem[]>([])
  const [catalogue, setCatalogue] = useState<ProtocolCard[]>([])
  const [filters,  setFilters]  = useState<SessionFilters>(EMPTY_FILTERS)

  const load = useCallback(() => {
    setStatus('loading')
    backendClient.history()
      .then(items => { setSessions(items); setStatus('ready') })
      .catch(() => setStatus('error'))
    // Only names the context options; the list works without it.
    backendClient.listProtocols()
      .then(setCatalogue)
      .catch(() => {})
  }, [])

  useEffect(() => { load() }, [load])

  const locale = deriveLocale(i18n.language)

  const contexts = useMemo(() => contextOptions(sessions, catalogue), [sessions, catalogue])
  const visible  = useMemo(() => filterSessions(sessions, filters), [sessions, filters])
  const filtering = hasActiveFilters(filters)
  const setFilter = (patch: Partial<SessionFilters>) => setFilters(f => ({ ...f, ...patch }))

  const fade = reduceMotion
    ? { initial: false, animate: { opacity: 1 }, exit: { opacity: 0 } }
    : {
        initial: { opacity: 0 },
        animate: { opacity: 1, transition: { duration: 0.2, ease: EASE } },
        exit:    { opacity: 0, transition: { duration: 0.12 } },
      }

  const list = {
    hidden: {},
    show:   { transition: { staggerChildren: reduceMotion ? 0 : 0.05 } },
  }
  const row = reduceMotion
    ? { hidden: { opacity: 1 }, show: { opacity: 1 } }
    : {
        hidden: { opacity: 0, y: 10 },
        show:   { opacity: 1, y: 0, transition: { duration: 0.35, ease: EASE } },
      }

  return (
    <div className="bg-pulse-bg min-h-full">
      <div className="mx-auto max-w-content px-4 md:px-6 py-6 md:py-10 flex flex-col gap-6">

        {/* Header */}
        <div className="text-center py-2">
          <h1 className="heading-page">{t('resultsTitle')}</h1>
        </div>

        <AnimatePresence mode="wait" initial={false}>
          {status === 'loading' && (
            <motion.section key="loading" {...fade} className="card flex flex-col gap-4 p-6" aria-busy="true">
              <SectionTitle>{t('sessionsRecentTitle')}</SectionTitle>
              <SessionsListSkeleton />
            </motion.section>
          )}

          {status === 'error' && (
            <motion.div key="error" {...fade}>
              <StatePanel
                tone="error"
                title={t('engine2.sessions.errorTitle')}
                message={t('engine2.errors.resultsFailed')}
                actionLabel={t('engine2.results.retry')}
                onAction={load}
              />
            </motion.div>
          )}

          {status === 'ready' && sessions.length === 0 && (
            <motion.div key="empty" {...fade}>
              <StatePanel
                tone="empty"
                title={t('engine2.sessions.emptyTitle')}
                message={t('engine2.sessions.emptyBody')}
                actionLabel={t('engine2.sessions.emptyCta')}
                onAction={() => navigate('/guided-sessions')}
              />
            </motion.div>
          )}

          {status === 'ready' && sessions.length > 0 && (
            <motion.section key="list" {...fade} className="card flex flex-col gap-4 p-6">
              <div className="flex items-baseline justify-between gap-4">
                <SectionTitle>{t('sessionsRecentTitle')}</SectionTitle>
                <span className="text-xs text-pulse-grey tabular-nums" aria-live="polite">
                  {filtering
                    ? t('engine2.sessions.filters.countFiltered', { count: visible.length, total: sessions.length })
                    : t('engine2.sessions.count', { count: sessions.length })}
                </span>
              </div>

              <div
                role="group"
                aria-label={t('engine2.sessions.filters.label')}
                className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_1.5fr_auto] gap-3 items-end"
              >
                <FilterField id="sessions-filter-from" label={t('engine2.sessions.filters.from')}>
                  <input
                    id="sessions-filter-from"
                    type="date"
                    value={filters.from}
                    max={filters.to || undefined}
                    onChange={e => setFilter({ from: e.target.value })}
                    className="input-field text-sm"
                  />
                </FilterField>
                <FilterField id="sessions-filter-to" label={t('engine2.sessions.filters.to')}>
                  <input
                    id="sessions-filter-to"
                    type="date"
                    value={filters.to}
                    min={filters.from || undefined}
                    onChange={e => setFilter({ to: e.target.value })}
                    className="input-field text-sm"
                  />
                </FilterField>
                <FilterField id="sessions-filter-context" label={t('engine2.sessions.filters.context')}>
                  <select
                    id="sessions-filter-context"
                    value={filters.context}
                    onChange={e => setFilter({ context: e.target.value })}
                    className="input-field text-sm"
                  >
                    <option value="">{t('engine2.sessions.filters.allContexts')}</option>
                    {contexts.map(c => (
                      <option key={c.key} value={c.key}>
                        {c.key === NO_CONTEXT ? t('engine2.sessions.filters.noContext') : c.label}
                      </option>
                    ))}
                  </select>
                </FilterField>
                <button
                  type="button"
                  onClick={() => setFilters(EMPTY_FILTERS)}
                  disabled={!filtering}
                  className="btn-outline text-sm disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {t('engine2.sessions.filters.clear')}
                </button>
              </div>

              {visible.length === 0 && (
                <p className="text-sm text-pulse-dark-grey text-center py-6">
                  {t('engine2.sessions.filters.noMatches')}
                </p>
              )}

              <motion.ul className="flex flex-col gap-1" variants={list} initial="hidden" animate="show">
                {visible.map(session => {
                  const date = new Date(session.createdAt)
                  return (
                    <motion.li key={session.userProtocolId} variants={row}>
                      <button
                        type="button"
                        onClick={() => navigate(`/results2/${session.userProtocolId}/${session.protocolMechanicId}`)}
                        className="group w-full flex items-center gap-4 py-3 px-3 rounded-xl border border-transparent text-left transition-all duration-200 hover:bg-pulse-divider/50 hover:border-pulse-divider hover:shadow-card active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pulse-primary"
                      >
                        <div className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-lg bg-pulse-bg2 text-pulse-primary transition-transform duration-200 group-hover:scale-105">
                          <span className="text-[0.625rem] font-semibold uppercase leading-none">
                            {date.toLocaleDateString(locale, { month: 'short' })}
                          </span>
                          <span className="text-base font-bold leading-tight tabular-nums">{date.getDate()}</span>
                        </div>

                        <div className="flex flex-col gap-0.5 min-w-0 flex-1">
                          <span className="text-sm font-semibold text-pulse-black break-words">
                            {session.protocol.name}
                          </span>
                          <span className="text-xs text-pulse-dark-grey tabular-nums">
                            {formatSessionDate(date, locale)} · {formatSessionTime(date, locale)}
                          </span>
                        </div>

                        <ChevronIcon className="w-4 h-4 text-pulse-grey shrink-0 transition-transform duration-200 group-hover:translate-x-1 group-hover:text-pulse-primary" />
                      </button>
                    </motion.li>
                  )
                })}
              </motion.ul>
            </motion.section>
          )}
        </AnimatePresence>

      </div>
    </div>
  )
}

function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <p className="text-sm font-semibold text-pulse-dark-grey uppercase tracking-wider">{children}</p>
  )
}

function FilterField({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1 min-w-0">
      <label htmlFor={id} className="text-xs font-medium text-pulse-dark-grey">{label}</label>
      {children}
    </div>
  )
}

function ChevronIcon({ className }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <polyline points="9 18 15 12 9 6" />
    </svg>
  )
}

function SessionsListSkeleton() {
  return (
    <div className="flex flex-col gap-1" aria-hidden="true">
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className="w-full flex items-center gap-4 py-3 px-3">
          <div className="h-11 w-11 rounded-lg skeleton-shimmer shrink-0" />
          <div className="flex flex-col gap-2 min-w-0 flex-1">
            <div className="h-3.5 w-40 max-w-full rounded skeleton-shimmer" />
            <div className="h-3 w-24 rounded skeleton-shimmer" />
          </div>
        </div>
      ))}
    </div>
  )
}
