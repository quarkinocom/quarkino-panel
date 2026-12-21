import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { CurrenciesScreen } from "@/screens/currencies/CurrenciesScreen";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ code: string }>;
}): Promise<Metadata> {
  const { code } = await params;
  const t = await getTranslations("screens.currencies");
  return { title: `${decodeURIComponent(code)} · ${t("title")}` };
}

export default async function EditCurrencyPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <CurrenciesScreen view="form" editing params={{ code: decodeURIComponent(code) }} />;
}
