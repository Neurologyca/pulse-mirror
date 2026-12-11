import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import DashboardCard, { type HomeModuleCard } from '../../components/homeCards/DashboardCard'
import { pickCardIcon, pickCardImageForCard } from '../../components/homeCards/homeCardsCatalog'
import { useCaptureStore } from '../../store/captureStore'
import { backendClient, BackendError } from '../backendClient'
import type { ProtocolCard } from '../backendTypes'
import { groupProtocols, levelCount, type ProtocolGroup } from '../protocolGroups'
import ProtocolStartModal from './ProtocolStartModal'
import StatePanel from '../../components/StatePanel'
import { useHomeContextsStore } from '../../store/homeContextsStore'
import ContextLayoutEditor from './ContextLayoutEditor'

type GroupCard = HomeModuleCard & { group: ProtocolGroup }

// Engine's catalogue has no level above the group, so the featured row (no
// title, first) is defined here by group name, in this order. Every other
// group goes to "Other sessions" in catalogue order.
const FEATURED_GROUPS = ['wellness check-in', 'clarity under pressure', 'projected authenticity']

function featuredIndex(card: GroupCard): number {
  return FEATURED_GROUPS.indexOf(card.group.title.trim().toLowerCase())
}

// On Home, "Wellness check-in" offers only its on-demand protocol, so the modal
// skips the level picker and Start goes straight to it. /guided-sessions keeps
// the full group. Falls back to the whole group if Engine renames it.
const ON_DEMAND = /on-?demand/i

function homeGroup(group: ProtocolGroup): ProtocolGroup {
  if (group.title.trim().toLowerCase() !== 'wellness check-in') return group
  const onDemand = group.protocols.filter((p) => ON_DEMAND.test(p.name))
  return onDemand.length > 0 ? { ...group, protocols: onDemand } : group
}

// The guided sessions: every protocol Engine offers this tenant, one card per
// protocol group. Nothing is hard-coded: a protocol Neurologyca publishes shows
// up here on its own.
const NO_KEYS: string[] = []

interface Props {
  /** Apply the saved Home layout (order + hidden). Off on /guided-sessions,
   * so a context hidden on Home is still reachable there. */
  homeLayout?: boolean
  /** Home contexts edit mode (Settings → Tools → "Edit Home contexts"). */
  editing?: boolean
  onExitEdit?: () => void
}

export default function ProtocolCatalog({ homeLayout = false, editing = false, onExitEdit }: Props = {}) {
  const { t } = useTranslation()
  const storedOrder = useHomeContextsStore((s) => s.order)
  const storedHidden = useHomeContextsStore((s) => s.hidden)
  const savedOrder = homeLayout ? storedOrder : NO_KEYS
  const savedHidden = homeLayout ? storedHidden : NO_KEYS
  const setLayout = useHomeContextsStore((s) => s.setLayout)
  const navigate = useNavigate()
  const setProtocol = useCaptureStore((s) => s.setProtocol)
  const [protocols, setProtocols] = useState<ProtocolCard[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [selected, setSelected] = useState<ProtocolGroup | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    setError(null)
    setProtocols(null)
    backendClient
      .listProtocols()
      .then((list) => {
        if (!cancelled) setProtocols(list)
      })
      .catch((e: unknown) => {
        if (cancelled) return
        const code = e instanceof BackendError ? e.code : ''
        setError(code === 'E_ENGINE_NOT_CONFIGURED' ? t('engine2.errors.engineNotConfigured') : t('engine2.errors.catalogFailed'))
      })
    return () => {
      cancelled = true
    }
  }, [t, attempt])

  const cards: GroupCard[] = useMemo(
    () =>
      groupProtocols(protocols ?? []).map((rawGroup, i) => {
        const group = homeLayout ? homeGroup(rawGroup) : rawGroup
        const picked = pickCardImageForCard(group.title, group.protocols[0]?.name)
        const count = levelCount(group.protocols)
        return {
          group,
          heading: group.title,
          subheading: count > 1 ? t('engine2.levelsCount', { count }) : group.protocols[0].objective ?? '',
          img: picked.img,
          alt: picked.alt,
          imgBg: picked.bg,
          moduleIcon: pickCardIcon(i),
        }
      }),
    [protocols, t, homeLayout],
  )

  // Default layout (featured in FEATURED_GROUPS order, then the rest), then
  // re-sorted by the saved order. Groups missing from it keep going last.
  const orderedCards: GroupCard[] = useMemo(() => {
    const featured = cards.filter((c) => featuredIndex(c) >= 0).sort((a, b) => featuredIndex(a) - featuredIndex(b))
    const base = [...featured, ...cards.filter((c) => featuredIndex(c) < 0)]
    if (savedOrder.length === 0) return base
    const pos = (c: GroupCard) => {
      const i = savedOrder.indexOf(c.group.key)
      return i >= 0 ? i : savedOrder.length + base.indexOf(c)
    }
    return [...base].sort((a, b) => pos(a) - pos(b))
  }, [cards, savedOrder])

  if (error) {
    return (
      <StatePanel
        tone="error"
        title={t('engine2.sessions.errorTitle')}
        message={error}
        actionLabel={t('engine2.results.retry')}
        onAction={() => setAttempt((n) => n + 1)}
      />
    )
  }

  if (!protocols) {
    return (
      <div className="flex flex-col md:flex-row gap-4 md:gap-6 w-full" aria-busy="true">
        {[0, 1, 2].map((i) => (
          <div key={i} className="w-full sm:w-[21.25rem] sm:min-w-[21.25rem] flex flex-col gap-2 rounded-2xl border border-pulse-divider p-2">
            <div className="w-full aspect-video rounded-lg skeleton-shimmer" />
            <div className="h-4 w-2/3 rounded skeleton-shimmer m-2" />
          </div>
        ))}
      </div>
    )
  }

  if (cards.length === 0) {
    return <StatePanel tone="empty" title={t('engine2.sessions.catalogEmptyTitle')} message={t('engine2.noProtocols')} />
  }

  if (editing) {
    return (
      <ContextLayoutEditor
        cards={orderedCards.map((c) => ({ ...c, key: c.group.key, title: c.group.title }))}
        hiddenKeys={savedHidden}
        onCancel={() => onExitEdit?.()}
        onSave={(order, hidden) => {
          setLayout(order, hidden)
          onExitEdit?.()
        }}
      />
    )
  }

  const visibleCards = orderedCards.filter((c) => !savedHidden.includes(c.group.key))
  // Once customized, the user's order wins: one row, no featured/other split.
  const rows =
    savedOrder.length > 0
      ? [{ key: 'custom', title: null as string | null, rowCards: visibleCards }]
      : [
          { key: 'featured', title: null as string | null, rowCards: visibleCards.filter((c) => featuredIndex(c) >= 0) },
          { key: 'other', title: t('engine2.catalogOther'), rowCards: visibleCards.filter((c) => featuredIndex(c) < 0) },
        ]

  return (
    <>
      <div className="flex flex-col gap-6">
        {rows
          .filter((row) => row.rowCards.length > 0)
          .map((row) => (
            <section
              key={row.key}
              {...(row.title ? { 'aria-labelledby': `catalog-row-${row.key}` } : { 'aria-label': t('engine2.catalogFeatured') })}
            >
              {row.title && (
                <h3 id={`catalog-row-${row.key}`} className="text-base font-semibold text-pulse-black mb-2 px-3">
                  {row.title}
                </h3>
              )}
              {/* Every card at once, wrapping onto new lines. */}
              <div className="flex flex-wrap gap-4 md:gap-6 w-full items-stretch px-3 pt-1 pb-6">
                {row.rowCards.map((card) => (
                  <div key={card.group.key} className="flex">
                    <DashboardCard card={card} onClick={() => setSelected(card.group)} />
                  </div>
                ))}
              </div>
            </section>
          ))}

        {/* Teaser for upcoming sessions: no img → DashboardCard's "blocked"
            illustration, lock overlay and pill (disabled, not clickable). */}
        <div className="px-3 pt-1 pb-6">
          <DashboardCard
            card={{
              img: '',
              alt: '',
              heading: t('home.testsSection.moreContextsComingSoon'),
              moduleIcon: 'lavender',
              disabled: true,
              comingSoonLabel: t('navInDevelopment'),
            }}
          />
        </div>
      </div>
      {selected && (
        <ProtocolStartModal
          group={selected}
          onClose={() => setSelected(null)}
          onConfirm={(protocol) => {
            setProtocol(protocol)
            navigate('/capture')
          }}
        />
      )}
    </>
  )
}
