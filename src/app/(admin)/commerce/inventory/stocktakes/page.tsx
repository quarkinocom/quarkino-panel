import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { InventoryScreen } from "@/screens/inventory/InventoryScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.inventory");
  return { title: t("views.stocktakes.title") };
}

export default function Page() {
  return (
    <RouteMessages namespaces={["screens.inventory"]}>
      <InventoryScreen view="stocktakes" />
    </RouteMessages>
  );
}
