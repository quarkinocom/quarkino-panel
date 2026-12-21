import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { InventoryScreen } from "@/screens/inventory/InventoryScreen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.inventory");
  return { title: t("views.units.title") };
}

export default async function Page({ params }: { params: Promise<{ entryId: string }> }) {
  const { entryId } = await params;
  return <InventoryScreen view="units" params={{ entryId: decodeURIComponent(entryId) }} />;
}
