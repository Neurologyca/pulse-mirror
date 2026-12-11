import { useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import { IndicatorCard } from './ResultsBlocks'
import { displayIndicator, groupIndicators, type IndicatorValue } from '../results/resultsView'

// Indicators split into DevLab's groups (HCI_GROUPS), each one collapsible
// (Animated accordion pattern of the style guide). All groups start open.
export default function IndicatorGroups({ indicators }: { indicators: readonly IndicatorValue[] }) {
  const groups = groupIndicators(indicators)
  return (
    <div className="flex flex-col gap-5">
      {groups.map((g) => (
        <IndicatorGroup key={g.id} id={g.id} items={g.items} />
      ))}
    </div>
  )
}

function IndicatorGroup({ id, items }: { id: string; items: IndicatorValue[] }) {
  const { t } = useTranslation()
  const reduceMotion = useReducedMotion()
  const [open, setOpen] = useState(true)
  const bodyId = `indicator-group-${id}`
  return (
    <div className="flex flex-col gap-3">
      <h3>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={open ? bodyId : undefined}
          onClick={() => setOpen((o) => !o)}
          className="inline-flex items-center gap-2 rounded text-left text-sm font-semibold text-pulse-black transition-colors hover:text-pulse-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pulse-primary"
        >
          {t(`engine2.results.groups.${id}`)}
          <span className="text-xs font-normal text-pulse-grey tabular-nums">{items.length}</span>
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className={`flex-shrink-0 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
          >
            <path d="M6 9l6 6 6-6" />
          </svg>
        </button>
      </h3>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={bodyId}
            initial={reduceMotion ? false : { height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={reduceMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
            transition={reduceMotion ? { duration: 0 } : { duration: 0.22, ease: [0.25, 0.1, 0.25, 1] }}
            className="overflow-hidden"
          >
            <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {items.map((d, i) => {
                const shown = displayIndicator(d.key, d.value)
                return <IndicatorCard key={d.key} hciKey={d.key} value={shown.value} unit={shown.unit} index={i % 6} />
              })}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
