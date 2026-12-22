import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { DivisionsScreen } from "@/screens/divisions/DivisionsScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.divisions");
  return { title: t("views.search.title") };
}

export default function FindDivisionPage() {
  return (
    <RouteMessages namespaces={["screens.divisions"]}>
      <DivisionsScreen view="search" />
    </RouteMessages>
  );
}
