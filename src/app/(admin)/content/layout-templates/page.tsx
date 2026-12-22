import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { LayoutTemplatesScreen } from "@/screens/layout-templates/LayoutTemplatesScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.layout-templates");
  return { title: t("title") };
}

export default function Page() {
  return (
    <RouteMessages namespaces={["screens.layout-templates"]}>
      <LayoutTemplatesScreen view="list" />
    </RouteMessages>
  );
}
