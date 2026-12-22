import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { InventoryScreen } from "@/screens/inventory/InventoryScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.inventory");
  return { title: t("words.edit-unit-title") };
}

export default async function Page({
  params,
}: {
  params: Promise<{ entryId: string; id: string }>;
}) {
  const { entryId, id } = await params;
  return (
    <RouteMessages namespaces={["screens.inventory"]}>
      <InventoryScreen
        view="unitForm"
        editing
        params={{ entryId: decodeURIComponent(entryId), id: decodeURIComponent(id) }}
      />
    </RouteMessages>
  );
}
