import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { SettingsScreen } from "@/screens/settings/SettingsScreen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.settings");
  return { title: t("views.keys.title") };
}

export default function SettingKeysPage() {
  return <SettingsScreen view="keys" />;
}
