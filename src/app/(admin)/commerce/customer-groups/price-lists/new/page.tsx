import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { CustomerGroupsScreen } from "@/screens/customer-groups/CustomerGroupsScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.customer-groups");
  return { title: t("views.priceListForm.title") };
}

export default function Page() {
  return (
    <RouteMessages namespaces={["screens.customer-groups"]}>
      <CustomerGroupsScreen view="priceListForm" />
    </RouteMessages>
  );
}
