import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { CollectionsScreen } from "@/screens/collections/CollectionsScreen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.collections");
  return { title: t("views.form.title") };
}

export default function NewCollectionPage() {
  return <CollectionsScreen view="form" />;
}
