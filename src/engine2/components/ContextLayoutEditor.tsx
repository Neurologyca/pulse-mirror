import { useState, type DragEvent, type KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'
import DashboardCard, { type HomeModuleCard } from '../../components/homeCards/DashboardCard'

type EditableCard = HomeModuleCard & { key: string; title: string }
type ListId = 'visible' | 'hidden'

interface Props {
  cards: EditableCard[]
  hiddenKeys: string[]
  onSave: (order: string[], hidden: string[]) => void
  onCancel: () => void
}

// Edit mode of the Home guided sessions: two sections (visible / hidden), each
// card draggable between and within them, with a show/hide switch. Arrow keys
// on the drag handle reorder for keyboard users. Nothing is stored until Save.
export default function ContextLayoutEditor({ cards, hiddenKeys, onSave, onCancel }: Props) {
  const { t } = useTranslation()
  const byKey = new Map(cards.map((c) => [c.key, c]))
  const [lists, setLists] = useState<Record<ListId, string[]>>(() => ({
    visible: cards.filter((c) => !hiddenKeys.includes(c.key)).map((c) => c.key),
    hidden: cards.filter((c) => hiddenKeys.includes(c.key)).map((c) => c.key),
  }))
  const [dragKey, setDragKey] = useState<string | null>(null)
  const [overList, setOverList] = useState<ListId | null>(null)

  // Moves `key` into `to`, before `beforeKey` (or at the end).
  function move(key: string, to: ListId, beforeKey: string | null) {
    if (key === beforeKey) return
    setLists((prev) => {
      const next: Record<ListId, string[]> = {
        visible: prev.visible.filter((k) => k !== key),
        hidden: prev.hidden.filter((k) => k !== key),
      }
      const idx = beforeKey ? next[to].indexOf(beforeKey) : -1
      next[to] = idx >= 0 ? [...next[to].slice(0, idx), key, ...next[to].slice(idx)] : [...next[to], key]
      return next
    })
  }

  function listOf(key: string): ListId {
    return lists.visible.includes(key) ? 'visible' : 'hidden'
  }

  function onHandleKey(e: KeyboardEvent, key: string) {
    const list = listOf(key)
    const items = lists[list]
    const i = items.indexOf(key)
    if ((e.key === 'ArrowUp' || e.key === 'ArrowLeft') && i > 0) {
      e.preventDefault()
      move(key, list, items[i - 1])
    } else if ((e.key === 'ArrowDown' || e.key === 'ArrowRight') && i < items.length - 1) {
      e.preventDefault()
      move(key, list, items[i + 2] ?? null)
    }
  }

  function onDropCard(e: DragEvent, list: ListId, beforeKey: string | null) {
    e.preventDefault()
    e.stopPropagation()
    if (dragKey) move(dragKey, list, beforeKey)
    setDragKey(null)
    setOverList(null)
  }

  function renderSection(list: ListId) {
    const items = lists[list]
    const titleId = `context-editor-${list}`
    return (
      <section aria-labelledby={titleId}>
        <h3 id={titleId} className="text-base font-semibold text-pulse-black mb-2 px-3">
          {t(`engine2.contextEditor.${list}`)} <span className="text-pulse-grey font-normal">({items.length})</span>
        </h3>
        <div
          onDragOver={(e) => {
            e.preventDefault()
            setOverList(list)
          }}
          onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOverList(null)
          }}
          onDrop={(e) => onDropCard(e, list, null)}
          className={`flex flex-wrap gap-4 md:gap-6 w-full items-stretch min-h-[10rem] rounded-2xl border-2 border-dashed p-3 transition-colors ${
            overList === list ? 'border-pulse-primary bg-pulse-primary/5' : 'border-pulse-divider'
          }`}
        >
          {items.length === 0 && (
            <p className="m-auto text-sm text-pulse-grey">{t(`engine2.contextEditor.empty_${list}`)}</p>
          )}
          {items.map((key) => {
            const card = byKey.get(key)
            if (!card) return null
            const isVisible = list === 'visible'
            return (
              <div
                key={key}
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.effectAllowed = 'move'
                  e.dataTransfer.setData('text/plain', key)
                  setDragKey(key)
                }}
                onDragEnd={() => {
                  setDragKey(null)
                  setOverList(null)
                }}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => onDropCard(e, list, key)}
                className={`relative flex cursor-grab active:cursor-grabbing [&_img]:pointer-events-none ${
                  dragKey === key ? 'opacity-40' : ''
                }`}
              >
                {/* Same wrapper as Home (`flex`, card h-full); controls are
                    overlaid inside the card so it keeps its Home size. */}
                <div className={`flex ${isVisible ? '' : 'opacity-60'}`}>
                  <DashboardCard card={card} tabIndex={-1} />
                </div>
                <div className="absolute top-4 left-4 right-4 flex items-center justify-between gap-2 pointer-events-none">
                  <button
                    type="button"
                    onKeyDown={(e) => onHandleKey(e, key)}
                    aria-label={t('engine2.contextEditor.reorderLabel', { name: card.title })}
                    className="pointer-events-auto p-1 rounded-full bg-white/90 shadow-sm text-pulse-dark-grey hover:text-pulse-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pulse-primary cursor-grab"
                  >
                    <GripIcon />
                  </button>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={isVisible}
                    aria-label={t('engine2.contextEditor.showLabel', { name: card.title })}
                    onClick={() => move(key, isVisible ? 'hidden' : 'visible', null)}
                    className="pointer-events-auto flex items-center gap-2 rounded-full bg-white/90 shadow-sm pl-3 pr-1 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pulse-primary"
                  >
                    <span className="text-xs font-medium text-pulse-dark-grey">
                      {t(isVisible ? 'engine2.contextEditor.shown' : 'engine2.contextEditor.hiddenState')}
                    </span>
                    <span className={`w-10 h-6 rounded-full flex-shrink-0 relative transition-colors ${isVisible ? 'bg-pulse-primary' : 'bg-pulse-divider'}`}>
                      <span className={`absolute top-1 w-4 h-4 rounded-full bg-white shadow transition-all ${isVisible ? 'left-5' : 'left-1'}`} />
                    </span>
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      </section>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl bg-pulse-primary/5 border border-pulse-primary/30 px-4 py-3">
        <div>
          <p className="m-0 text-sm font-semibold text-pulse-black">{t('engine2.contextEditor.title')}</p>
          <p className="m-0 text-xs text-pulse-dark-grey mt-0.5">{t('engine2.contextEditor.subtitle')}</p>
        </div>
        <div className="flex gap-2 shrink-0">
          <button type="button" onClick={onCancel} className="btn-outline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pulse-primary">
            {t('engine2.contextEditor.cancel')}
          </button>
          <button
            type="button"
            onClick={() => onSave([...lists.visible, ...lists.hidden], lists.hidden)}
            className="btn-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pulse-primary"
          >
            {t('engine2.contextEditor.save')}
          </button>
        </div>
      </div>
      {renderSection('visible')}
      {renderSection('hidden')}
    </div>
  )
}

function GripIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <circle cx="9" cy="6" r="1.6" />
      <circle cx="15" cy="6" r="1.6" />
      <circle cx="9" cy="12" r="1.6" />
      <circle cx="15" cy="12" r="1.6" />
      <circle cx="9" cy="18" r="1.6" />
      <circle cx="15" cy="18" r="1.6" />
    </svg>
  )
}
