import { useEffect, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { useTranslation, Trans } from "react-i18next";
import { usePulseAuthStore } from "../store/pulseAuthStore";
import ProtocolCatalog from "../engine2/components/ProtocolCatalog";

const nameGradientStyle = {
  color: "var(--color-brand-blue)",
} as const;

export default function DashboardPage() {
  const { t } = useTranslation();
  const user = usePulseAuthStore((s) => s.user?.displayName ?? null);
  const row1Ref = useRef<HTMLDivElement>(null);
  // Settings → Tools → "Edit Home contexts" opens /home?editContexts=1.
  const [searchParams, setSearchParams] = useSearchParams();
  const editingContexts = searchParams.get("editContexts") === "1";

  // Lock Row 1's initial height so later content changes never shrink it.
  useEffect(() => {
    const el = row1Ref.current;
    if (!el) return;
    const h = el.getBoundingClientRect().height;
    el.style.minHeight = `${h}px`;
  }, []);

  return (
    <div className="bg-pulse-bg min-h-full px-4 md:px-6 pt-8 md:pt-12 pb-12">
      {/* Rows size to their content: the ask box is hidden, so there is
          nothing to center vertically (1fr rows left a large gap on top). */}
      <div className="grid grid-rows-[auto_auto] relative min-w-0">
        {/* Row 1: welcome text pinned to the bottom of the top section */}
        <div
          ref={row1Ref}
          className="relative z-10 flex flex-col items-center justify-end pb-8 max-w-2xl mx-auto w-full"
        >
          <div className="text-center">
            <h1 className="heading-page">
              {user ? (
                <Trans
                  i18nKey="welcomeTitle"
                  values={{ name: user }}
                  components={{ 1: <span style={nameGradientStyle} /> }}
                />
              ) : (
                t("welcomeDefault")
              )}
            </h1>
            <p className="mt-3 text-pulse-dark-grey text-2xl md:text-3xl font-medium">
              {t("welcomeSubtitle")}
            </p>
          </div>
        </div>

        {/* Row 2: guided sessions (Engine 2.0 protocol catalogue), moved here
            from the former /guided-sessions sidebar tab. */}
        <section
          data-tour="home-guided-sessions"
          aria-labelledby="home-guided-sessions-title"
          className="relative z-10 max-w-6xl mx-auto w-full min-w-0 mt-2"
        >
          <h2
            id="home-guided-sessions-title"
            className="text-xl font-semibold text-pulse-black"
          >
            {t("guidedSessionsTitle")}
          </h2>
          <p className="mt-1 mb-4 text-pulse-dark-grey">
            {t("guidedSessionsSubtitle")}
          </p>
          <ProtocolCatalog
            homeLayout
            editing={editingContexts}
            onExitEdit={() => setSearchParams({}, { replace: true })}
          />
        </section>
      </div>

    </div>
  );
}
