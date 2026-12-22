import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { ServiceClientsScreen } from "@/screens/service-clients/ServiceClientsScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.service-clients");
  return { title: t("title") };
}

export default function ServiceClientsPage() {
  return (
    <RouteMessages namespaces={["screens.service-clients"]}>
      <ServiceClientsScreen view="list" />
    </RouteMessages>
  );
}
