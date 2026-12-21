import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { TransactionsScreen } from "@/screens/transactions/TransactionsScreen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.transactions");
  return { title: t("title") };
}

export default function Page() {
  return <TransactionsScreen view="list" />;
}
