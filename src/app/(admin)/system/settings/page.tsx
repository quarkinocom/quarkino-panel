import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { SettingsScreen } from "@/screens/settings/SettingsScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.settings");
  return { title: t("title") };
}

export default function SettingsPage() {
  return (
    <RouteMessages namespaces={["screens.settings"]}>
      <SettingsScreen view="page" />
    </RouteMessages>
  );
}
