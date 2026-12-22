import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { TaxScreen } from "@/screens/tax/TaxScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.tax");
  return { title: t("views.hub.title") };
}

export default function Page() {
  return (
    <RouteMessages namespaces={["screens.tax"]}>
      <TaxScreen view="hub" />
    </RouteMessages>
  );
}
