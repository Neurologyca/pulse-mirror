import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import PrivacyModal from '../../components/PrivacyModal'
import { levelFormats, parseLevel, questionCount, type ProtocolGroup } from '../protocolGroups'
import LevelCarousel from './LevelCarousel'

interface Props {
  group: ProtocolGroup
  onClose: () => void
  onConfirm: (protocol: { pid: string; name: string; contextId: string | null }) => void
  /** Protocol selected when the modal opens. */
  initialPid?: string
}

// "Sport Speech - Dificultad media" inside the "Sport Speech" group reads as
// "Dificultad media": the group is already the card's title.
export function levelLabel(protocolName: string, groupTitle: string): string {
  const prefix = `${groupTitle} - `
  return protocolName.startsWith(prefix) ? protocolName.slice(prefix.length) : protocolName
}

// Privacy consent and, when the group has several protocols, the level. Nothing
// is created in Engine here: the enrolment happens when the person presses
// Start on /capture.
export default function ProtocolStartModal({ group, onClose, onConfirm, initialPid }: Props) {
  const { t } = useTranslation()
  // Levelled families (Pressure L1..L5 plus their "- 1 Question" twins) show a
  // format choice and a level dropdown instead of one radio per protocol.
  const formats = levelFormats(group.protocols)
  const [selectedPid, setSelectedPid] = useState(
    () =>
      (initialPid && group.protocols.some((p) => p.pid === initialPid) ? initialPid : undefined) ??
      (formats ? (formats.oneQuestion[0] ?? formats.full[0])?.pid : group.protocols[0]?.pid) ??
      '',
  )
  const [agreed, setAgreed] = useState(false)
  const [showPrivacy, setShowPrivacy] = useState(false)
  const [infoOpen, setInfoOpen] = useState(false)
  const reduceMotion = useReducedMotion()
  const [consentError, setConsentError] = useState(false)
  // Remounts the checkbox so the shake replays on every blocked click.
  const [shakeKey, setShakeKey] = useState(0)
  const consentRef = useRef<HTMLElement>(null)
  const checkboxRef = useRef<HTMLInputElement>(null)
  const hasLevels = group.protocols.length > 1
  const selectedInfo = parseLevel(group.protocols.find((p) => p.pid === selectedPid)?.name ?? '')
  const currentFormat: 'full' | 'oneQuestion' = selectedInfo?.oneQuestion ? 'oneQuestion' : 'full'
  const selectedProtocol = group.protocols.find((p) => p.pid === selectedPid)
  // The roulette only when the current format has several levels to pick from.
  const currentHasLevels = !!formats && formats[currentFormat].filter((p) => parseLevel(p.name)).length > 1
  const selectedQuestions = questionCount(selectedProtocol)

  // Switching format keeps the level when the other format has it.
  function pickFormat(format: 'full' | 'oneQuestion') {
    if (!formats) return
    const list = formats[format]
    const match = list.find((p) => parseLevel(p.name)?.level === selectedInfo?.level) ?? list[0]
    if (match) setSelectedPid(match.pid)
  }

  function start() {
    if (!agreed) {
      setConsentError(true)
      setShakeKey((k) => k + 1)
      const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      consentRef.current?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' })
      // Focus after the remount so the new checkbox receives it.
      requestAnimationFrame(() => checkboxRef.current?.focus({ preventScroll: true }))
      return
    }
    const protocol = group.protocols.find((p) => p.pid === selectedPid)
    if (protocol) onConfirm({ pid: protocol.pid, name: protocol.name, contextId: protocol.group?.contextId ?? null })
  }

  return (
    <>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="protocol-start-title"
        className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose()
        }}
      >
        <div className="bg-white rounded-card shadow-modal w-full max-w-lg flex flex-col" style={{ maxHeight: '90vh' }}>
          <div className="flex items-center justify-between px-6 pt-5 pb-4 border-b border-pulse-divider flex-shrink-0">
            <h2 id="protocol-start-title" className="font-bold text-pulse-black text-lg">
              {group.title}
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label={t('closeLabel')}
              className="text-pulse-grey hover:text-pulse-black transition-colors p-1 rounded focus-visible:ring-2 focus-visible:ring-pulse-primary focus-visible:outline-none"
            >
              ✕
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-6 py-5 flex flex-col gap-5">
            {formats && (
              <div className="flex flex-col gap-5">
                {formats.full.length > 0 && formats.oneQuestion.length > 0 && (
                  <fieldset className="flex flex-col gap-2">
                    <legend className="text-sm font-semibold text-pulse-black mb-2">{t('engine2.chooseFormat')}</legend>
                    <div className="flex w-full rounded-full bg-pulse-bg2 p-1">
                      {(['oneQuestion', 'full'] as const).map((format) => (
                        <label
                          key={format}
                          className={`flex-1 cursor-pointer rounded-full py-2 text-center text-sm font-semibold transition-colors focus-within:ring-2 focus-within:ring-pulse-primary ${
                            currentFormat === format ? 'bg-white text-pulse-primary shadow-card' : 'text-pulse-dark-grey hover:text-pulse-black'
                          }`}
                        >
                          <input
                            type="radio"
                            name="protocol-format"
                            value={format}
                            checked={currentFormat === format}
                            onChange={() => pickFormat(format)}
                            className="sr-only"
                          />
                          {format === 'full' ? t('engine2.formatFull') : t('engine2.formatOneQuestion')}
                        </label>
                      ))}
                    </div>
                    {/* What the chosen format means, so switching it says what changes. */}
                    {selectedQuestions > 0 && (
                      <p className="text-sm text-pulse-dark-grey" aria-live="polite">
                        {t('engine2.formatQuestionCount', { count: selectedQuestions })}
                      </p>
                    )}
                  </fieldset>
                )}

                {currentHasLevels ? (
                  <div className="flex flex-col gap-2">
                    <h3 id="protocol-difficulty-label" className="text-sm font-semibold text-pulse-black mb-2">
                      {t('engine2.chooseDifficulty')}
                    </h3>
                    <LevelCarousel
                      items={formats[currentFormat]}
                      selectedPid={selectedPid}
                      onChange={setSelectedPid}
                      labelledBy="protocol-difficulty-label"
                    />
                  </div>
                ) : (
                  // A format with a single session and no levels (Speech Hiring's
                  // full battery runs every level): nothing to pick, only what it is.
                  selectedProtocol?.objective && (
                    <section className="flex flex-col gap-1">
                      <h3 className="text-xs font-semibold uppercase tracking-wide text-pulse-grey">{t('engine2.aboutSession')}</h3>
                      <p className="text-base text-pulse-black leading-relaxed">{selectedProtocol.objective}</p>
                    </section>
                  )
                )}
              </div>
            )}

            {hasLevels && !formats && (
              <fieldset className="flex flex-col gap-2">
                <legend className="text-sm font-semibold text-pulse-black mb-2">{t('engine2.chooseLevel')}</legend>
                {group.protocols.map((p) => (
                  <label
                    key={p.pid}
                    className={`flex items-start gap-3 p-3 rounded-xl border-2 cursor-pointer transition-colors focus-within:ring-2 focus-within:ring-pulse-primary ${
                      selectedPid === p.pid ? 'border-pulse-primary bg-pulse-primary/5' : 'border-pulse-divider hover:border-pulse-primary/40'
                    }`}
                  >
                    <input
                      type="radio"
                      name="protocol-level"
                      value={p.pid}
                      checked={selectedPid === p.pid}
                      onChange={() => setSelectedPid(p.pid)}
                      className="mt-1 accent-pulse-primary"
                    />
                    <span className="flex flex-col">
                      <span className="text-sm font-medium text-pulse-black">{levelLabel(p.name, group.title)}</span>
                      {p.objective && <span className="text-xs text-pulse-dark-grey">{p.objective}</span>}
                    </span>
                  </label>
                ))}
              </fieldset>
            )}

            {!hasLevels && group.protocols[0]?.objective && (
              <section className="flex flex-col gap-1">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-pulse-grey">{t('engine2.aboutSession')}</h3>
                <p className="text-base text-pulse-black leading-relaxed">{group.protocols[0].objective}</p>
              </section>
            )}

            {/* Legal block: secondary information, so smaller and muted, grouped with the consent it asks for. */}
            <section
              ref={consentRef}
              aria-labelledby="protocol-consent-title"
              className={`flex flex-col gap-3 p-4 rounded-xl border-2 transition-colors ${
                consentError ? 'border-pulse-error bg-pulse-error/5' : 'border-pulse-divider bg-pulse-bg2'
              }`}
            >
              {/* Collapsed by default: the heading opens the full explanation. */}
              <h3 id="protocol-consent-title">
                <button
                  type="button"
                  aria-expanded={infoOpen}
                  aria-controls={infoOpen ? 'protocol-consent-body' : undefined}
                  onClick={() => setInfoOpen((o) => !o)}
                  className={`flex w-full items-center justify-between gap-2 text-left text-xs font-semibold uppercase tracking-wide rounded transition-colors focus-visible:ring-2 focus-visible:ring-pulse-primary focus-visible:outline-none ${
                    consentError ? 'text-pulse-error' : 'text-pulse-grey hover:text-pulse-black'
                  }`}
                >
                  {t('engine2.dataProtection')}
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
                    className={`flex-shrink-0 transition-transform duration-200 ${infoOpen ? 'rotate-180' : ''}`}
                  >
                    <path d="M6 9l6 6 6-6" />
                  </svg>
                </button>
              </h3>
              <AnimatePresence initial={false}>
                {infoOpen && (
                  <motion.div
                    id="protocol-consent-body"
                    initial={reduceMotion ? false : { height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={reduceMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
                    transition={reduceMotion ? { duration: 0 } : { duration: 0.22, ease: [0.25, 0.1, 0.25, 1] }}
                    className="overflow-hidden"
                  >
                    <p className="text-xs text-pulse-dark-grey leading-relaxed">
                      {t('engine2.consentBody')}{' '}
                      <button
                        type="button"
                        onClick={() => setShowPrivacy(true)}
                        className="underline text-pulse-primary hover:text-pulse-accent transition-colors focus-visible:ring-2 focus-visible:ring-pulse-primary focus-visible:outline-none rounded"
                      >
                        {t('engine2.privacyPolicyLink')}
                      </button>
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>

              <label htmlFor="protocol-consent" className="flex items-start gap-3 cursor-pointer">
                <input
                  key={shakeKey}
                  ref={checkboxRef}
                  id="protocol-consent"
                  type="checkbox"
                  checked={agreed}
                  aria-invalid={consentError}
                  aria-describedby={consentError ? 'protocol-consent-error' : undefined}
                  onChange={(e) => {
                    setAgreed(e.target.checked)
                    if (e.target.checked) setConsentError(false)
                  }}
                  className={`mt-0.5 h-5 w-5 flex-shrink-0 accent-pulse-primary rounded focus-visible:ring-2 focus-visible:ring-pulse-primary focus-visible:outline-none ${
                    consentError ? 'ring-2 ring-pulse-error ring-offset-2 motion-safe:animate-shake' : ''
                  }`}
                />
                <span className={`text-sm font-medium leading-relaxed ${consentError ? 'text-pulse-error' : 'text-pulse-black'}`}>
                  {t('engine2.consentAgreement')}
                </span>
              </label>

              {consentError && (
                <p id="protocol-consent-error" role="alert" className="text-xs font-semibold text-pulse-error">
                  {t('engine2.consentRequired')}
                </p>
              )}
            </section>
          </div>

          <div className="flex justify-end gap-2 px-6 pb-5 pt-3 border-t border-pulse-divider flex-shrink-0">
            <button
              type="button"
              onClick={start}
              disabled={!selectedPid}
              className="bg-pulse-primary text-white rounded-full px-6 py-2.5 text-sm font-semibold hover:bg-pulse-accent transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-2 focus-visible:ring-2 focus-visible:ring-pulse-primary focus-visible:outline-none"
            >
              {t('startSessionLabel')}
            </button>
          </div>
        </div>
      </div>

      {showPrivacy && <PrivacyModal onClose={() => setShowPrivacy(false)} onOpenContact={() => setShowPrivacy(false)} />}
    </>
  )
}
