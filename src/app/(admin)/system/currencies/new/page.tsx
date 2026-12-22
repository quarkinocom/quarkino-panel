import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { CurrenciesScreen } from "@/screens/currencies/CurrenciesScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.currencies");
  return { title: t("views.form.title") };
}

export default function NewCurrencyPage() {
  return (
    <RouteMessages namespaces={["screens.currencies"]}>
      <CurrenciesScreen view="form" />
    </RouteMessages>
  );
}
