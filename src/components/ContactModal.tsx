import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { motion, useReducedMotion } from "framer-motion";
import { PrivacyNotice } from "./PrivacyModal";

type Props = { onClose: () => void };

const CONTACT_EMAIL = "info@neurologyca.com";

export default function ContactModal({ onClose }: Props) {
  const { t } = useTranslation();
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

  return (
    <motion.div
      className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="contact-modal-title"
      initial={reduceMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.18 }}
    >
      <motion.div
        className="bg-white dark:bg-pulse-dark-grey rounded-card shadow-modal w-full max-w-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        initial={reduceMotion ? false : { opacity: 0, y: 12, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      >
        {/* Header */}
        <div className="flex items-center gap-2.5 px-6 py-4 border-b border-pulse-divider">
          <MailIcon className="text-pulse-primary w-5 h-5 flex-shrink-0" />
          <h2
            id="contact-modal-title"
            className="flex-1 font-semibold text-pulse-black dark:text-white text-base"
          >
            {t("contactModalTitle")}
          </h2>
          <button
            onClick={onClose}
            aria-label={t("closeLabel")}
            className="text-pulse-dark-grey hover:text-pulse-black dark:hover:text-white transition-colors p-1 focus-visible:ring-2 focus-visible:ring-pulse-primary rounded"
          >
            <svg
              viewBox="0 0 24 24"
              width="18"
              height="18"
              stroke="currentColor"
              strokeWidth="2"
              fill="none"
            >
              <path d="M18 6 6 18" />
              <path d="m6 6 12 12" />
            </svg>
          </button>
        </div>

        <div className="overflow-y-auto">
          <ContactContent />
        </div>
      </motion.div>
    </motion.div>
  );
}

/** Contact info + data protection notice. Shared by the modal and Settings > Contact. */
export function ContactContent() {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col">
      <div className="px-6 py-6 flex flex-col gap-4 text-sm text-pulse-dark-grey">
        <p>{t("contactDirectMessage")}</p>
        <a
          href={`mailto:${CONTACT_EMAIL}`}
          className="inline-flex items-center gap-2 self-start text-pulse-primary font-medium hover:underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pulse-primary rounded"
        >
          <MailIcon className="w-4 h-4 flex-shrink-0" />
          {CONTACT_EMAIL}
        </a>
      </div>
      <div className="px-6 pb-6">
        <div className="rounded-xl border border-pulse-divider bg-pulse-bg2 p-4">
          <PrivacyNotice />
        </div>
      </div>
    </div>
  );
}

function MailIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      width="16"
      height="16"
      className={className}
      aria-hidden="true"
    >
      <rect x="2" y="4" width="20" height="16" rx="2" />
      <path d="M2 7l10 7 10-7" />
    </svg>
  );
}
