import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { CustomerGroupsScreen } from "@/screens/customer-groups/CustomerGroupsScreen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.customer-groups");
  return { title: t("views.priceListForm.title") };
}

export default function Page() {
  return <CustomerGroupsScreen view="priceListForm" />;
}
