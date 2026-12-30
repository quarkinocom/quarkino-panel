import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { HelpdeskScreen } from "@/screens/helpdesk/HelpdeskScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.helpdesk");
  return { title: t("title") };
}

export default function Page() {
  return (
    <RouteMessages namespaces={["screens.helpdesk"]}>
      <HelpdeskScreen view="cannedForm" />
    </RouteMessages>
  );
}
