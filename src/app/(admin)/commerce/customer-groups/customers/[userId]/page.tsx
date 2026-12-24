import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { CustomerGroupsScreen } from "@/screens/customer-groups/CustomerGroupsScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.customer-groups");
  return { title: t("title") };
}

export default async function Page({ params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params;
  return (
    <RouteMessages namespaces={["screens.customer-groups"]}>
      <CustomerGroupsScreen view="customer" params={{ userId: decodeURIComponent(userId) }} />
    </RouteMessages>
  );
}
