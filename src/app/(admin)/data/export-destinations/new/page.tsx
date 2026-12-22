import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { ExportDestinationsScreen } from "@/screens/export-destinations/ExportDestinationsScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.export-destinations");
  return { title: t("title") };
}

export default function Page() {
  return (
    <RouteMessages namespaces={["screens.export-destinations"]}>
      <ExportDestinationsScreen view="form" />
    </RouteMessages>
  );
}
