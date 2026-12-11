import { useState, useRef, useEffect, type CSSProperties } from "react";
import { useTranslation } from "react-i18next";
import i18n from "i18next";
import LoginModal from "../components/LoginModal";

const LANGS = [
  { code: "en", key: "languageEN" },
  { code: "es", key: "languageES" },
];

export default function WelcomePage() {
  const { t } = useTranslation();
  const [showLogin, setShowLogin] = useState(false);
  const [showLangs, setShowLangs] = useState(false);
  const langRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (langRef.current && !langRef.current.contains(e.target as Node))
        setShowLangs(false);
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const gradWord: CSSProperties = {
    color: "var(--color-brand-blue)",
  };
  const gradFlipped: CSSProperties = {
    ...gradWord,
    display: "inline-block",
    transform: "scaleX(-1)",
  };

  return (
    <div className="page-gradient min-h-screen flex flex-col relative overflow-hidden">
      {/* ── Top bar ─────────────────────────────────────────────────────────── */}
      <header className="flex items-center px-6 md:px-10 py-4 md:py-5 gap-4 relative z-20">
        {/* Logo + name */}
        <div className="flex flex-col items-start flex-1 md:flex-row md:items-center md:gap-2">
          <div style={{ fontFamily: "'NeuroFont', sans-serif", fontSize: "2rem", lineHeight: 1.2 }}>
            <span style={gradWord}>
              puls
              <span style={gradFlipped}>e</span>
            </span>
          </div>
        </div>

        {/* Language switcher */}
        <div ref={langRef} className="relative">
          <button
            onClick={() => setShowLangs((v) => !v)}
            className="flex items-center gap-1.5 px-3 py-1.5 md:px-6 md:py-2.5 rounded-btn border border-pulse-divider text-xs md:text-sm font-medium text-pulse-dark-grey hover:border-pulse-primary transition-colors bg-white/70"
          >
            <GlobeIcon />
            <span className="hidden md:inline">
              {t(
                LANGS.find((l) => l.code === i18n.language)?.key ??
                  "languageEN",
              )}
            </span>
            <span className="hidden md:inline">
              <ChevronIcon open={showLangs} />
            </span>
          </button>
          {showLangs && (
            <div className="absolute right-0 mt-1 bg-white rounded-xl shadow-modal border border-pulse-divider overflow-hidden z-10 min-w-full">
              {LANGS.map((l) => (
                <button
                  key={l.code}
                  onClick={() => {
                    i18n.changeLanguage(l.code);
                    setShowLangs(false);
                  }}
                  className={`w-full text-left px-4 py-2 text-xs font-medium transition-colors ${
                    i18n.language === l.code
                      ? "text-pulse-primary bg-pulse-divider/50"
                      : "text-pulse-dark-grey hover:bg-pulse-divider/40"
                  }`}
                >
                  {t(l.key)}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Login button */}
        <button
          onClick={() => setShowLogin(true)}
          className="btn-primary md:!px-10"
        >
          {t("login")}
        </button>
      </header>

      {/* ── Main content ────────────────────────────────────────────────────── */}
      <main className="flex-1 px-6 md:px-10 relative z-10">
        <div className="flex flex-col gap-6 mt-10 ml-0 md:ml-4 w-full md:w-3/5">
          {/* Hero heading */}
          <div>
            <p className="text-pulse-black leading-[1.05] text-hero-sm md:text-hero">
              {t("heroLine1")}
            </p>
            <p className="text-pulse-brand-blue font-medium leading-[1.05] text-hero-sm md:text-hero mb-6 md:mb-10">
              {t("heroLine2")}
            </p>
          </div>

          {/* Feature list */}
          <div className="flex flex-col gap-3 max-w-full md:max-w-[420px]">
            {[t("feature1"), t("feature2"), t("feature3"), t("feature4")].map(
              (text, i) => (
                <div key={i} className="flex items-baseline gap-3">
                  <div className="w-6 h-6 rounded-full bg-pulse-brand-blue text-white flex items-center justify-center text-xs font-light flex-shrink-0 dark:text-[#1A1A2E]">
                    {i + 1}
                  </div>
                  <p className="text-pulse-black text-base md:text-lg leading-6 md:leading-7">
                    {text}
                  </p>
                </div>
              ),
            )}
          </div>
        </div>
      </main>

      {/* Hero image — pushed below viewport bottom, crops intentionally */}
      <div className="absolute left-0 w-full pointer-events-none z-0 bottom-[-2rem] md:bottom-[-8rem]">
        <img
          src="/images/landing-hero-image.svg"
          alt=""
          className="w-full block"
        />
      </div>

      {/* Version badge */}
      <div className="absolute bottom-4 right-6 text-xs text-gray-400 z-10">
        {import.meta.env.VITE_APP_VERSION ?? "v.i"}
      </div>

      {/* Login modal */}
      {showLogin && <LoginModal onClose={() => setShowLogin(false)} />}
    </div>
  );
}

function GlobeIcon() {
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M5 8l6 6" />
      <path d="M4 14h6" />
      <path d="M2 5h12" />
      <path d="M7 2h1" />
      <path d="M22 22l-5-10-5 10" />
      <path d="M14 18h6" />
    </svg>
  );
}

function ChevronIcon({ open }: { open: boolean }) {
  return (
    <svg
      width="11"
      height="11"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      className={`transition-transform ${open ? "rotate-180" : ""}`}
    >
      <polyline points="6 9 12 15 18 9" />
    </svg>
  );
}
