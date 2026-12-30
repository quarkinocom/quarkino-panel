import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { LanguagesScreen } from "@/screens/languages/LanguagesScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.languages");
  return { title: t("title") };
}

export default function Page() {
  return (
    <RouteMessages namespaces={["screens.languages"]}>
      <LanguagesScreen view="list" />
    </RouteMessages>
  );
}
