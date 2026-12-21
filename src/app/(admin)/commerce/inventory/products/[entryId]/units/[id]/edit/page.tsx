import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { InventoryScreen } from "@/screens/inventory/InventoryScreen";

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
    <InventoryScreen
      view="unitForm"
      editing
      params={{ entryId: decodeURIComponent(entryId), id: decodeURIComponent(id) }}
    />
  );
}
