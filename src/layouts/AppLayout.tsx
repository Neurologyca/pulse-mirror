import { useState, useEffect, type CSSProperties } from "react";
import { NavLink, Outlet, useNavigate, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { motion, useReducedMotion } from "framer-motion";
import { usePulseAuthStore } from "../store/pulseAuthStore";
import { pulseSignOut } from "../engine2/auth";
import { getBaselineStatus, subscribeBaselineStatus } from "../engine2/baseline";
import SettingsModal from "../components/SettingsModal";
import PrivacyModal from "../components/PrivacyModal";
import ContactModal from "../components/ContactModal";
import { useOnboardingTour } from "../hooks/useOnboardingTour";

// Nav icons
function HomeNavIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 17"
      fill="none"
      aria-hidden="true"
      style={{ flexShrink: 0 }}
    >
      <g transform="matrix(1.26315,0,0,1.26315,-2.10566,-2.23762)">
        <path
          d="M6.09,14.35L6.09,12.311C6.09,11.791 6.515,11.369 7.039,11.369L8.955,11.369C9.207,11.369 9.449,11.468 9.627,11.645C9.805,11.822 9.905,12.061 9.905,12.311L9.905,14.35C9.903,14.566 9.988,14.774 10.142,14.927C10.295,15.081 10.504,15.167 10.722,15.167L12.03,15.167C12.64,15.169 13.226,14.929 13.658,14.501C14.091,14.073 14.334,13.492 14.334,12.886L14.334,7.079C14.334,6.589 14.115,6.125 13.737,5.81L9.29,2.285C8.516,1.666 7.408,1.686 6.657,2.332L2.312,5.81C1.915,6.115 1.679,6.581 1.667,7.079L1.667,12.88C1.667,14.143 2.699,15.167 3.971,15.167L5.249,15.167C5.701,15.167 6.069,14.805 6.072,14.355L6.09,14.35Z"
          fill="currentColor"
          fillRule="nonzero"
        />
      </g>
    </svg>
  );
}
function InsightsNavIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 80 62"
      fill="none"
      aria-hidden="true"
      style={{ flexShrink: 0 }}
    >
      <path
        d="M72.7273 18.1836C67.4545 18.1836 64.5091 23.4198 65.7091 27.3105L52.8 40.2555C51.7091 39.9282 50.1091 39.9282 49.0182 40.2555L39.7455 30.9831C40.9818 27.0924 38.0364 21.8198 32.7273 21.8198C27.4545 21.8198 24.4727 27.056 25.7091 30.9831L9.12727 47.528C5.23636 46.328 0 49.2733 0 54.5459C0 58.5457 3.27273 61.8183 7.27273 61.8183C12.5455 61.8183 15.4909 56.5822 14.2909 52.6914L30.8364 36.1102C31.9273 36.4375 33.5273 36.4375 34.6182 36.1102L43.8909 45.3826C42.6545 49.2733 45.6 54.5459 50.9091 54.5459C56.1818 54.5459 59.1636 49.3097 57.9273 45.3826L70.8727 32.474C74.7636 33.6739 80 30.7286 80 25.4561C80 21.4562 76.7273 18.1836 72.7273 18.1836Z"
        fill="currentColor"
      />
      <path
        d="M50.9091 21.8174L54.3273 14.2904L61.8182 10.9087L54.3273 7.52699L50.9091 0L47.5636 7.52699L40 10.9087L47.5636 14.2904L50.9091 21.8174Z"
        fill="currentColor"
      />
      <path
        d="M9.09091 29.0991L10.9091 21.8267L18.1818 20.0085L10.9091 18.1904L9.09091 10.918L7.27273 18.1904L0 20.0085L7.27273 21.8267L9.09091 29.0991Z"
        fill="currentColor"
      />
    </svg>
  );
}
function GuidedSessionsNavIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      style={{ flexShrink: 0 }}
    >
      <rect x="1" y="1" width="6" height="6" rx="1.5" fill="currentColor" />
      <rect x="9" y="1" width="6" height="6" rx="1.5" fill="currentColor" />
      <rect x="1" y="9" width="6" height="6" rx="1.5" fill="currentColor" />
      <rect x="9" y="9" width="6" height="6" rx="1.5" fill="currentColor" />
    </svg>
  );
}
// Active link style. The active background is not painted here: it is a
// shared `motion.span` pill (layoutId) that slides between items.
const linkClass = ({ isActive }: { isActive: boolean }) =>
  `relative flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pulse-primary ${
    isActive
      ? "text-pulse-black"
      : "text-pulse-dark-grey hover:text-pulse-black hover:bg-pulse-divider/50"
  }`;

// Eases out fast and settles softly; shared by nav and page motion.
const EASE_OUT = [0.22, 1, 0.36, 1] as const;

// The sidebar width animates over SIDEBAR_TRANSITION_MS. The collapsed
// look (centered icons, "k"-only logo, no labels) must apply instantly when
// collapsing, but must NOT apply when expanding until the width animation
// has fully finished — otherwise icons/labels reflow mid-animation.
const SIDEBAR_TRANSITION_MS = 200;

export default function AppLayout() {
  const { t } = useTranslation();

  useOnboardingTour();

  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  // Drives the actual visual state of the sidebar contents (icon position,
  // labels, logo). Flips to `true` the instant collapsing starts, but only
  // flips back to `false` once the expand animation has fully finished.
  const [visualCollapsed, setVisualCollapsed] = useState(false);
  useEffect(() => {
    if (collapsed) {
      setVisualCollapsed(true);
      return;
    }
    const id = setTimeout(
      () => setVisualCollapsed(false),
      SIDEBAR_TRANSITION_MS,
    );
    return () => clearTimeout(id);
  }, [collapsed]);
  const [showSettings, setShowSettings] = useState(false);
  const [showPrivacy, setShowPrivacy] = useState(false);
  const [showContact, setShowContact] = useState(false);
  const [baselineExpired, setBaselineExpired] = useState<boolean | null>(null);

  useEffect(() => {
    // Engine 2.0: the server says whether the baseline is still valid.
    // Subscribe so a new baseline captured in Settings clears the dot live.
    const unsubscribe = subscribeBaselineStatus((result) => {
      setBaselineExpired(result === "NOT_FOUND" || !result.isValid);
    });
    void getBaselineStatus();
    return unsubscribe;
  }, []);
  const location = useLocation();
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();
  // Re-key the page wrapper per top-level section only, so param changes
  // inside a section (e.g. /results2/a -> /results2/b) never remount it.
  const routeKey = location.pathname.split("/")[1] ?? "";

  // /results* pages belong to the "Results" (/sessions) nav item.
  function isResultsUnder(to: string) {
    return to === "/sessions" && location.pathname.startsWith("/results");
  }

  const NAV: {
    to: string;
    labelKey: string;
    icon: JSX.Element;
    tourId: string;
    hidden?: boolean;
  }[] = [
    {
      to: "/home",
      labelKey: "navHome",
      icon: <HomeNavIcon />,
      tourId: "nav-home",
    },
    {
      to: "/guided-sessions",
      labelKey: "navGuidedSessions",
      icon: <GuidedSessionsNavIcon />,
      tourId: "nav-guided-sessions",
      // Guided sessions now live on Home, below the ask box.
      hidden: true,
    },
    {
      to: "/sessions",
      labelKey: "navSessions",
      icon: <InsightsNavIcon />,
      tourId: "nav-sessions",
    },
  ];
  async function handleSignOut() {
    await pulseSignOut();
    navigate("/", { replace: true });
  }
  const user = usePulseAuthStore((s) => s.user?.displayName ?? null);

  const gradWord: CSSProperties = {
    color: "var(--color-brand-blue)",
  };
  const gradFlipped: CSSProperties = {
    ...gradWord,
    display: "inline-block",
    transform: "scaleX(-1)",
  };

  // `idPrefix` keeps the desktop and mobile sidebars' sliding pills apart.
  function renderSidebar(isCollapsed: boolean, idPrefix: string) {
    return (
      <div className="flex flex-col h-full">
        {/* Logo */}
        <button
          type="button"
          onClick={() => navigate("/home")}
          aria-label={t("navHome")}
          className={`flex items-center py-5 focus-visible:ring-2 focus-visible:ring-pulse-black rounded-lg ${
            isCollapsed ? "px-0 justify-center w-full" : "px-5"
          }`}
        >
          <div
            style={{
              fontFamily: "'NeuroFont', sans-serif",
              fontSize: "1.2rem",
              lineHeight: 1.2,
            }}
          >
            {isCollapsed ? (
              <span style={gradWord}>p</span>
            ) : (
              <span style={gradWord}>
                puls<span style={gradFlipped}>e</span>
              </span>
            )}
          </div>
        </button>

        <div className="w-full h-px bg-pulse-divider" />

        {/* Navigation */}
        <nav
          className={`flex-1 min-h-0 overflow-y-auto py-4 flex flex-col gap-1 ${isCollapsed ? "px-2" : "px-3"}`}
        >
          {NAV.filter(({ hidden }) => !hidden).map(({ to, labelKey, icon, tourId }) => (
            <NavLink
              key={to}
              to={to}
              data-tour={tourId}
              title={isCollapsed ? t(labelKey) : undefined}
              aria-label={isCollapsed ? t(labelKey) : undefined}
              className={({ isActive }) =>
                `${linkClass({
                  isActive: isActive || isResultsUnder(to),
                })} ${isCollapsed ? "justify-center px-2" : ""}`
              }
              onClick={() => setOpen(false)}
            >
              {({ isActive }) => (
                <>
                  {(isActive || isResultsUnder(to)) && (
                    <motion.span
                      layoutId={`${idPrefix}-nav-pill`}
                      aria-hidden="true"
                      className="absolute inset-0 rounded-lg bg-pulse-nav-active border border-pulse-nav-border"
                      transition={
                        reduceMotion
                          ? { duration: 0 }
                          : { type: "spring", stiffness: 520, damping: 40 }
                      }
                    />
                  )}
                  <span className="relative flex items-center gap-3">
                    {icon}
                    {!isCollapsed && (
                      <span className="whitespace-nowrap">{t(labelKey)}</span>
                    )}
                  </span>
                </>
              )}
            </NavLink>
          ))}
        </nav>

        {/* Privacy: a quiet secondary row, same rhythm as the nav items.
            Contact lives inside Settings. */}
        <div className={`shrink-0 pb-2 ${isCollapsed ? "px-2" : "px-3"}`}>
          <button
            type="button"
            onClick={() => setShowPrivacy(true)}
            title={isCollapsed ? t("navPrivacy") : undefined}
            aria-label={isCollapsed ? t("navPrivacy") : undefined}
            className={`group w-full ${linkClass({ isActive: false })} ${isCollapsed ? "justify-center px-2" : ""}`}
          >
            <span className="text-pulse-grey transition-colors group-hover:text-pulse-primary">
              <ShieldIcon />
            </span>
            {!isCollapsed && (
              <>
                <span className="whitespace-nowrap">{t("navPrivacy")}</span>
                <span
                  aria-hidden="true"
                  className="ml-auto text-pulse-grey opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100"
                >
                  <ChevronRightIcon />
                </span>
              </>
            )}
          </button>
        </div>

        <div className="w-full h-px bg-pulse-divider" />

        {/* Bottom bar: user · settings */}
        <BottomBar
          user={user}
          onOpenSettings={() => setShowSettings(true)}
          onOpenContact={() => setShowContact(true)}
          baselineExpired={baselineExpired}
          collapsed={isCollapsed}
        />
      </div>
    );
  }

  const sidebar = renderSidebar(false, "mobile");

  return (
    <div className="flex h-screen bg-pulse-bg overflow-hidden">
      {/* Desktop sidebar — always visible, collapsible */}
      <aside
        className={`hidden md:flex relative bg-white border-r border-pulse-divider flex-col flex-shrink-0 transition-all duration-200 ${
          collapsed ? "w-16" : "w-60"
        }`}
      >
        {renderSidebar(visualCollapsed, "desktop")}
        <button
          onClick={() => setCollapsed((c) => !c)}
          aria-label={collapsed ? t("expandSidebar") : t("collapseSidebar")}
          title={collapsed ? t("expandSidebar") : t("collapseSidebar")}
          className="absolute top-6 -right-3 w-6 h-6 rounded-full bg-white border border-pulse-divider flex items-center justify-center text-pulse-dark-grey hover:text-pulse-black hover:bg-pulse-divider/50 transition-colors focus-visible:ring-2 focus-visible:ring-pulse-black z-30"
        >
          <svg
            width="12"
            height="12"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className="transition-transform duration-200"
            style={{ transform: collapsed ? "rotate(180deg)" : undefined }}
          >
            <path d="M15 18l-6-6 6-6" />
          </svg>
        </button>
      </aside>

      {/* Mobile overlay */}
      {open && (
        <div
          className="fixed inset-0 bg-black/40 z-20 md:hidden"
          onClick={() => setOpen(false)}
        />
      )}

      {/* Mobile sidebar — slides in */}
      <aside
        className={`fixed top-0 left-0 h-full w-60 bg-white z-30 flex-col flex-shrink-0 transition-transform duration-200 md:hidden ${
          open ? "flex translate-x-0" : "-translate-x-full"
        }`}
      >
        {sidebar}
      </aside>

      {/* Main content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Mobile top bar */}
        <header className="md:hidden flex items-center gap-4 px-4 py-3 bg-white border-b border-pulse-divider">
          <button
            onClick={() => setOpen(true)}
            className="text-pulse-dark-grey p-1"
            aria-label="Open menu"
          >
            <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor">
              <rect y="3" width="20" height="2" rx="1" />
              <rect y="9" width="20" height="2" rx="1" />
              <rect y="15" width="20" height="2" rx="1" />
            </svg>
          </button>
          <div className="flex items-center gap-2">
            <div
              style={{
                fontFamily: "'NeuroFont', sans-serif",
                fontSize: "1.2rem",
                lineHeight: 1.2,
              }}
            >
              <span style={gradWord}>
                puls<span style={gradFlipped}>e</span>
              </span>
            </div>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-auto scrollbar-app">
          <motion.div
            key={routeKey}
            className="h-full"
            initial={reduceMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.18, ease: EASE_OUT }}
          >
            <Outlet />
          </motion.div>
        </main>
      </div>

      {showSettings && (
        <SettingsModal
          onClose={() => setShowSettings(false)}
          onSignOut={handleSignOut}
          baselineExpired={baselineExpired}
        />
      )}
      {showPrivacy && (
        <PrivacyModal
          onClose={() => setShowPrivacy(false)}
          onOpenContact={() => {
            setShowPrivacy(false);
            setShowContact(true);
          }}
        />
      )}
      {showContact && <ContactModal onClose={() => setShowContact(false)} />}
    </div>
  );
}

function BottomBar({
  user,
  onOpenSettings,
  onOpenContact,
  baselineExpired,
  collapsed,
}: {
  user: string | null;
  onOpenSettings: () => void;
  onOpenContact: () => void;
  baselineExpired?: boolean | null;
  collapsed?: boolean;
}) {
  const { t } = useTranslation();
  const iconClass =
    "p-2 rounded-lg text-pulse-dark-grey hover:text-pulse-black hover:bg-pulse-divider/50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pulse-primary";

  return (
    <div
      className={`py-3 flex items-center gap-1 ${collapsed ? "px-2 flex-col justify-center" : "px-3"}`}
    >
      {!collapsed && (
        <span className="flex-1 text-xs text-pulse-dark-grey truncate px-2 whitespace-nowrap">
          {user}
        </span>
      )}
      <button
        type="button"
        onClick={onOpenContact}
        className={`${iconClass} hidden`}
        aria-label={t("navContact")}
        title={t("navContact")}
      >
        <EnvelopeIcon />
      </button>
      <button
        type="button"
        onClick={onOpenSettings}
        className={`${iconClass} relative`}
        aria-label={t("settingsLabel")}
        title={collapsed ? t("settingsLabel") : undefined}
        data-tour="settings-button"
      >
        <GearIcon />
        {baselineExpired === true && (
          <span className="absolute top-2 right-2 w-1.5 h-1.5 rounded-full bg-red-500" />
        )}
      </button>
    </div>
  );
}

function ShieldIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{ flexShrink: 0 }}
    >
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      <path d="M9 12l2 2 4-4" />
    </svg>
  );
}

function ChevronRightIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M9 18l6-6-6-6" />
    </svg>
  );
}

function EnvelopeIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{ flexShrink: 0 }}
    >
      <rect x="2" y="4" width="20" height="16" rx="2" />
      <path d="M2 7l10 7 10-7" />
    </svg>
  );
}

function GearIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  );
}
