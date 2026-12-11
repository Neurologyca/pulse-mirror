import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { driver } from "driver.js";
import "driver.js/dist/driver.css";

const ONBOARDING_TOUR_KEY = "pulse-onboarding-tour-seen";

export function useOnboardingTour() {
  const { t } = useTranslation();

  useEffect(() => {
    if (localStorage.getItem(ONBOARDING_TOUR_KEY) === "true") return;

    const tourDriver = driver({
      showProgress: true,
      nextBtnText: t("tourNext"),
      prevBtnText: t("tourPrev"),
      doneBtnText: t("tourDone"),
      onDestroyed: () => {
        localStorage.setItem(ONBOARDING_TOUR_KEY, "true");
      },
      steps: [
        {
          element: '[data-tour="nav-home"]',
          popover: {
            title: t("tourHomeTitle"),
            description: t("tourHomeDescription"),
          },
        },
        {
          element: '[data-tour="home-guided-sessions"]',
          popover: {
            title: t("tourContextCardsTitle"),
            description: t("tourContextCardsDescription"),
          },
        },
        {
          element: '[data-tour="nav-sessions"]',
          popover: {
            title: t("tourSessionsTitle"),
            description: t("tourSessionsDescription"),
          },
        },
        {
          element: '[data-tour="settings-button"]',
          popover: {
            title: t("tourSettingsTitle"),
            description: t("tourSettingsDescription"),
          },
        },
      ],
    });

    tourDriver.drive();

    return () => {
      tourDriver.destroy();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
