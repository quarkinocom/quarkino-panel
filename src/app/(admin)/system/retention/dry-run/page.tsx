import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { RetentionScreen } from "@/screens/retention/RetentionScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.retention");
  return { title: t("views.dry.title") };
}

export default function Page() {
  return (
    <RouteMessages namespaces={["screens.retention"]}>
      <RetentionScreen view="dry" />
    </RouteMessages>
  );
}
