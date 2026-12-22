import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { InventoryScreen } from "@/screens/inventory/InventoryScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.inventory");
  return { title: t("views.units.title") };
}

export default async function Page({ params }: { params: Promise<{ entryId: string }> }) {
  const { entryId } = await params;
  return (
    <RouteMessages namespaces={["screens.inventory"]}>
      <InventoryScreen view="units" params={{ entryId: decodeURIComponent(entryId) }} />
    </RouteMessages>
  );
}
