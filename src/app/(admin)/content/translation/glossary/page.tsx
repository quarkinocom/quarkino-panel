import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { TranslationScreen } from "@/screens/translation/TranslationScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.translation");
  return { title: t("title") };
}

export default function GlossaryPage() {
  return (
    <RouteMessages namespaces={["screens.translation"]}>
      <TranslationScreen view="glossary" />
    </RouteMessages>
  );
}
