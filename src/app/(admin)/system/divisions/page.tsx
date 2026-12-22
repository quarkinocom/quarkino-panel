import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { DivisionsScreen } from "@/screens/divisions/DivisionsScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.divisions");
  return { title: t("title") };
}

export default function DivisionsPage() {
  return (
    <RouteMessages namespaces={["screens.divisions"]}>
      <DivisionsScreen view="tree" />
    </RouteMessages>
  );
}
