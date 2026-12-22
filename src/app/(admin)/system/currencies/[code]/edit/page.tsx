import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { CurrenciesScreen } from "@/screens/currencies/CurrenciesScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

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
  return (
    <RouteMessages namespaces={["screens.currencies"]}>
      <CurrenciesScreen view="form" editing params={{ code: decodeURIComponent(code) }} />
    </RouteMessages>
  );
}
