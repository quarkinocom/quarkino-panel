import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { CustomerGroupsScreen } from "@/screens/customer-groups/CustomerGroupsScreen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.customer-groups");
  return { title: t("title") };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <CustomerGroupsScreen view="priceListEdit" editing params={{ id: decodeURIComponent(id) }} />
  );
}
