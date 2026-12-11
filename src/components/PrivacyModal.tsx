import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { motion, useReducedMotion } from "framer-motion";

type Props = {
  onClose: () => void;
  onOpenContact: () => void;
};

const CONTACT_EMAIL = "info@neurologyca.com";

export default function PrivacyModal({ onClose }: Props) {
  const { t } = useTranslation();
  const [activeIdx, setActiveIdx] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);
  const sectionRefs = useRef<(HTMLElement | null)[]>([]);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  const sections = [
    {
      icon: <ShieldCheckIcon />,
      title: t("privacyDataProtectionTitle"),
      content: (
        <p className="text-sm text-pulse-dark-grey leading-relaxed">
          <LinkifiedEmail text={t("privacyDataProtectionBody")} />
        </p>
      ),
    },
    {
      icon: <LockIcon />,
      title: t("privacyConfidentialityTitle"),
      content: (
        <p className="text-sm text-pulse-dark-grey leading-relaxed">
          <LinkifiedEmail text={t("privacyConfidentialityBody")} />
        </p>
      ),
    },
    {
      icon: <OrgIcon />,
      title: t("privacyInfo1Title"),
      content: (
        <div className="flex flex-col gap-1.5">
          <p className="text-sm text-pulse-dark-grey">{t("privacyInfo1Responsible")}</p>
          {/* Tax ID and address belong to the former controller (S.L.); hidden until the Ltd details are provided. */}
          <p className="hidden">{t("privacyInfo1Nif")}</p>
          <p className="hidden">{t("privacyInfo1Address")}</p>
          <p className="text-sm text-pulse-dark-grey">{t("privacyInfo1Email")}</p>
        </div>
      ),
    },
    {
      icon: <MailIcon />,
      title: t("privacyInfo2Title"),
      content: <p className="text-sm text-pulse-dark-grey">{t("privacyInfo2Email")}</p>,
    },
    {
      icon: <TargetIcon />,
      title: t("privacyInfo3Title"),
      content: (
        <p className="text-sm text-pulse-dark-grey leading-relaxed">{t("privacyInfo3Body")}</p>
      ),
    },
    {
      icon: <ScaleIcon />,
      title: t("privacyInfo4Title"),
      content: (
        <p className="text-sm text-pulse-dark-grey leading-relaxed">{t("privacyInfo4Body")}</p>
      ),
    },
    {
      icon: <DatabaseIcon />,
      title: t("privacyInfo5Title"),
      content: <BulletList items={[t("privacyInfo5Item1")]} />,
    },
    {
      icon: <ShareIcon />,
      title: t("privacyInfo6Title"),
      content: <BulletList items={[t("privacyInfo6Item1")]} />,
    },
    {
      icon: <GlobeIcon />,
      title: t("privacyInfo7Title"),
      content: <p className="text-sm text-pulse-dark-grey">{t("privacyInfo7Body")}</p>,
    },
    {
      icon: <ClockIcon />,
      title: t("privacyInfo8Title"),
      content: <BulletList items={[t("privacyInfo8Item1"), t("privacyInfo8Item2")]} />,
    },
    {
      icon: <ShieldCheckIcon />,
      title: t("privacyInfo9Title"),
      content: (
        <BulletList
          items={[
            t("privacyInfo9Item1"),
            t("privacyInfo9Item2"),
            t("privacyInfo9Item3"),
            t("privacyInfo9Item4"),
            t("privacyInfo9Item5"),
            t("privacyInfo9Item6"),
            t("privacyInfo9Item7"),
            t("privacyInfo9Item8"),
          ]}
        />
      ),
    },
    {
      icon: <SourceIcon />,
      title: t("privacyInfo10Title"),
      content: <p className="text-sm text-pulse-dark-grey">{t("privacyInfo10Body")}</p>,
    },
  ];

  // Scroll-spy: the active section is the last one whose top has passed the reading line.
  const handleScroll = () => {
    const root = scrollRef.current;
    if (!root) return;
    const line = root.scrollTop + 32;
    let idx = 0;
    sectionRefs.current.forEach((el, i) => {
      if (el && el.offsetTop <= line) idx = i;
    });
    if (root.scrollTop + root.clientHeight >= root.scrollHeight - 4) {
      idx = sectionRefs.current.length - 1;
    }
    setActiveIdx(idx);
  };

  const goTo = (i: number) => {
    const root = scrollRef.current;
    const el = sectionRefs.current[i];
    if (!root || !el) return;
    root.scrollTo({ top: el.offsetTop - 20, behavior: reduceMotion ? "auto" : "smooth" });
    setActiveIdx(i);
  };

  return (
    <motion.div
      className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="privacy-modal-title"
      initial={reduceMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.18 }}
    >
      <motion.div
        className="bg-white rounded-card shadow-modal w-full max-w-3xl h-[min(720px,90vh)] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        initial={reduceMotion ? false : { opacity: 0, y: 12, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      >
        {/* Header */}
        <div className="flex items-center gap-2.5 px-6 py-4 border-b border-pulse-divider flex-shrink-0">
          <ShieldIcon className="text-pulse-primary w-5 h-5 flex-shrink-0" />
          <h2
            id="privacy-modal-title"
            className="flex-1 font-semibold text-pulse-black text-base"
          >
            {t("privacyModalTitle")}
          </h2>
          <button
            onClick={onClose}
            aria-label={t("closeLabel")}
            className="text-pulse-dark-grey hover:text-pulse-black transition-colors p-1 rounded focus-visible:ring-2 focus-visible:ring-pulse-primary focus-visible:outline-none"
          >
            <svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" strokeWidth="2" fill="none">
              <path d="M18 6 6 18" /><path d="m6 6 12 12" />
            </svg>
          </button>
        </div>

        <div className="flex flex-1 min-h-0">
          {/* Index */}
          <nav
            aria-labelledby="privacy-modal-title"
            className="hidden md:flex w-60 flex-shrink-0 flex-col gap-0.5 overflow-y-auto border-r border-pulse-divider bg-pulse-bg px-3 py-4"
          >
            {sections.map((sec, i) => {
              const isActive = activeIdx === i;
              return (
                <button
                  key={i}
                  type="button"
                  onClick={() => goTo(i)}
                  aria-current={isActive ? "true" : undefined}
                  className={`relative flex items-start gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs leading-snug transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pulse-primary ${
                    isActive
                      ? "bg-pulse-nav-active text-pulse-black font-semibold"
                      : "text-pulse-dark-grey hover:bg-pulse-divider/50 hover:text-pulse-black"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`mt-px w-4 h-4 flex-shrink-0 transition-colors ${isActive ? "text-pulse-primary" : "text-pulse-grey"}`}
                  >
                    {sec.icon}
                  </span>
                  <span>{sec.title}</span>
                </button>
              );
            })}
          </nav>

          {/* Content: every section visible, one continuous read */}
          <div
            ref={scrollRef}
            onScroll={handleScroll}
            className="relative flex-1 min-w-0 overflow-y-auto px-6 md:px-8 py-6"
          >
            <div className="flex flex-col gap-7">
              {sections.map((sec, i) => (
                <section
                  key={i}
                  ref={(el) => {
                    sectionRefs.current[i] = el;
                  }}
                  aria-labelledby={`privacy-heading-${i}`}
                  className={i === 1 ? "pb-7 border-b border-pulse-divider" : undefined}
                >
                  <div className="flex items-center gap-2.5 mb-2.5">
                    <span
                      aria-hidden="true"
                      className="w-7 h-7 flex-shrink-0 rounded-lg bg-pulse-primary/10 text-pulse-primary flex items-center justify-center"
                    >
                      {sec.icon}
                    </span>
                    <h3
                      id={`privacy-heading-${i}`}
                      className="text-sm font-semibold text-pulse-black"
                    >
                      {sec.title}
                    </h3>
                  </div>
                  <div className="pl-[2.375rem]">{sec.content}</div>
                </section>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-pulse-divider flex-shrink-0">
          <button onClick={onClose} className="btn-primary w-full">
            {t("privacyModalClose")}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

/** Data protection + confidentiality notice. Used by Settings > Contact. */
export function PrivacyNotice() {
  const { t } = useTranslation();
  const blocks = [
    { title: t("privacyDataProtectionTitle"), body: t("privacyDataProtectionBody") },
    { title: t("privacyConfidentialityTitle"), body: t("privacyConfidentialityBody") },
  ];

  return (
    <div className="flex flex-col gap-5">
      {blocks.map((b) => (
        <section key={b.title} className="flex flex-col gap-1.5">
          <h3 className="text-xs font-semibold text-pulse-dark-grey uppercase tracking-wider">
            {b.title}
          </h3>
          <p className="text-sm leading-relaxed text-pulse-dark-grey">
            <LinkifiedEmail text={b.body} />
          </p>
        </section>
      ))}
    </div>
  );
}

function LinkifiedEmail({ text }: { text: string }) {
  const parts = text.split(CONTACT_EMAIL);
  return (
    <>
      {parts.map((part, i) => (
        <span key={i}>
          {part}
          {i < parts.length - 1 && (
            <a
              href={`mailto:${CONTACT_EMAIL}`}
              className="text-pulse-primary font-medium underline underline-offset-2 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pulse-primary"
            >
              {CONTACT_EMAIL}
            </a>
          )}
        </span>
      ))}
    </>
  );
}

function BulletList({ items }: { items: string[] }) {
  return (
    <ul className="flex flex-col gap-1.5">
      {items.map((item, i) => (
        <li key={i} className="flex gap-2 text-sm text-pulse-dark-grey">
          <span className="text-pulse-primary flex-shrink-0 mt-1" aria-hidden="true">
            <svg width="8" height="8" viewBox="0 0 8 8" fill="currentColor">
              <circle cx="4" cy="4" r="3" />
            </svg>
          </span>
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

function ShieldIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
    </svg>
  );
}

function LockIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="11" width="18" height="11" rx="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
  );
}

function OrgIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
      <polyline points="9 22 9 12 15 12 15 22" />
    </svg>
  );
}

function MailIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="2" y="4" width="20" height="16" rx="2" />
      <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
    </svg>
  );
}

function TargetIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="10" /><circle cx="12" cy="12" r="6" /><circle cx="12" cy="12" r="2" />
    </svg>
  );
}

function ScaleIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z" />
      <path d="m2 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z" />
      <path d="M7 21h10" /><path d="M12 3v18" />
      <path d="M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2" />
    </svg>
  );
}

function DatabaseIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <ellipse cx="12" cy="5" rx="9" ry="3" />
      <path d="M3 5v14c0 1.66 4.03 3 9 3s9-1.34 9-3V5" />
      <path d="M3 12c0 1.66 4.03 3 9 3s9-1.34 9-3" />
    </svg>
  );
}

function ShareIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" />
      <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
      <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
    </svg>
  );
}

function GlobeIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <line x1="2" y1="12" x2="22" y2="12" />
      <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
    </svg>
  );
}

function ClockIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
    </svg>
  );
}

function ShieldCheckIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      <polyline points="9 12 11 14 15 10" />
    </svg>
  );
}

function SourceIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 22C6.48 22 2 17.52 2 12S6.48 2 12 2" />
      <polyline points="17 2 22 2 22 7" />
      <line x1="12" y1="12" x2="22" y2="2" />
    </svg>
  );
}
