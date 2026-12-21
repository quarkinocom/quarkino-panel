import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { TaxonomiesScreen } from "@/screens/taxonomies/TaxonomiesScreen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.taxonomies");
  return { title: t("views.termForm.title") };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <TaxonomiesScreen view="termForm" params={{ id: decodeURIComponent(id) }} />;
}
