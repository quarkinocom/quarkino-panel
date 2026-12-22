import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { TaxonomiesScreen } from "@/screens/taxonomies/TaxonomiesScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.taxonomies");
  return { title: t("views.termEdit.title") };
}

export default async function Page({
  params,
}: {
  params: Promise<{ id: string; termId: string }>;
}) {
  const { id, termId } = await params;
  return (
    <RouteMessages namespaces={["screens.taxonomies"]}>
      <TaxonomiesScreen
        view="termEdit"
        editing
        params={{ id: decodeURIComponent(id), termId: decodeURIComponent(termId) }}
      />
    </RouteMessages>
  );
}
