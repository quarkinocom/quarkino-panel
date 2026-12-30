import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { TaxonomiesScreen } from "@/screens/taxonomies/TaxonomiesScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.taxonomies");
  return { title: t("views.terms.title") };
}

export default function Page() {
  return (
    <RouteMessages namespaces={["screens.taxonomies"]}>
      <TaxonomiesScreen view="terms" />
    </RouteMessages>
  );
}
