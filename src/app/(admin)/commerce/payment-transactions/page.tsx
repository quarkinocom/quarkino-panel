import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { TransactionsScreen } from "@/screens/transactions/TransactionsScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.transactions");
  return { title: t("title") };
}

export default function Page() {
  return (
    <RouteMessages namespaces={["screens.transactions"]}>
      <TransactionsScreen view="list" />
    </RouteMessages>
  );
}
