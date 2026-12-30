import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { HelpdeskSettingsScreen } from "@/screens/helpdesk-settings/HelpdeskSettingsScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.helpdesk-settings");
  return { title: t("title") };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <RouteMessages namespaces={["screens.helpdesk-settings"]}>
      <HelpdeskSettingsScreen view="widgetForm" editing params={{ id: decodeURIComponent(id) }} />
    </RouteMessages>
  );
}
