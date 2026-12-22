import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { OrdersScreen } from "@/screens/orders/OrdersScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.orders");
  return { title: t("views.invoice.title") };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <RouteMessages namespaces={["screens.orders"]}>
      <OrdersScreen view="invoice" params={{ id: decodeURIComponent(id) }} />
    </RouteMessages>
  );
}
