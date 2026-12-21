import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { CollectionsScreen } from "@/screens/collections/CollectionsScreen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.collections");
  return { title: t("title") };
}

export default function CollectionsPage() {
  return <CollectionsScreen view="list" />;
}
