import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { FeaturesScreen } from "@/screens/features/FeaturesScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.features");
  return { title: t("title") };
}

export default function FeaturesPage() {
  return (
    <RouteMessages namespaces={["screens.features"]}>
      <FeaturesScreen />
    </RouteMessages>
  );
}
