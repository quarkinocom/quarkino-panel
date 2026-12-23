import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { StorageScreen } from "@/screens/storage/StorageScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.storage");
  return { title: t("title") };
}

export default function Page() {
  return (
    <RouteMessages namespaces={["screens.storage"]}>
      <StorageScreen view="migrations" />
    </RouteMessages>
  );
}
