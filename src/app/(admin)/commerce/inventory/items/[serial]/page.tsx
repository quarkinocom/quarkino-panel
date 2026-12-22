import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { InventoryScreen } from "@/screens/inventory/InventoryScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.inventory");
  return { title: t("views.item.title") };
}

export default async function Page({ params }: { params: Promise<{ serial: string }> }) {
  const { serial } = await params;
  return (
    <RouteMessages namespaces={["screens.inventory"]}>
      <InventoryScreen view="item" params={{ serial: decodeURIComponent(serial) }} />
    </RouteMessages>
  );
}
