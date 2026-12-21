import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { InventoryScreen } from "@/screens/inventory/InventoryScreen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.inventory");
  return { title: t("views.item.title") };
}

export default async function Page({ params }: { params: Promise<{ serial: string }> }) {
  const { serial } = await params;
  return <InventoryScreen view="item" params={{ serial: decodeURIComponent(serial) }} />;
}
