import { useTranslation } from "react-i18next";
import ProtocolCatalog from "../engine2/components/ProtocolCatalog";

export default function GuidedSessionsPage() {
  const { t } = useTranslation();

  return (
    <div className="bg-pulse-bg min-h-full px-4 md:px-6 pt-8 md:pt-12 pb-12">
      {/* max-w-6xl so the card carousels show more than ~2 cards per row */}
      <div className="max-w-6xl mx-auto w-full min-w-0">
        <div className="text-center py-2 mb-6">
          <h1 className="heading-page">{t("guidedSessionsTitle")}</h1>
          <p className="mt-3 text-pulse-dark-grey text-2xl md:text-3xl font-medium">
            {t("guidedSessionsSubtitle")}
          </p>
        </div>
        <ProtocolCatalog />
      </div>
    </div>
  );
}
