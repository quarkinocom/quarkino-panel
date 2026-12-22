import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { ReportsScreen } from "@/screens/reports/ReportsScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.reports");
  return { title: t("views.schedules.title") };
}

export default function Page() {
  return (
    <RouteMessages namespaces={["screens.reports"]}>
      <ReportsScreen view="schedules" />
    </RouteMessages>
  );
}
