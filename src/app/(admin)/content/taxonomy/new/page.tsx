import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { TaxonomiesScreen } from "@/screens/taxonomies/TaxonomiesScreen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.taxonomies");
  return { title: t("views.form.title") };
}

export default function Page() {
  return <TaxonomiesScreen view="form" />;
}
