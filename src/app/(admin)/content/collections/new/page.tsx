import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { CollectionsScreen } from "@/screens/collections/CollectionsScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.collections");
  return { title: t("views.form.title") };
}

export default function NewCollectionPage() {
  return (
    <RouteMessages namespaces={["screens.collections"]}>
      <CollectionsScreen view="form" />
    </RouteMessages>
  );
}
