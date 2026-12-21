import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { OrdersScreen } from "@/screens/orders/OrdersScreen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.orders");
  return { title: t("views.invoices.title") };
}

export default function Page() {
  return <OrdersScreen view="invoices" />;
}
