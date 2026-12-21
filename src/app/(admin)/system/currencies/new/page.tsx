import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { CurrenciesScreen } from "@/screens/currencies/CurrenciesScreen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.currencies");
  return { title: t("views.form.title") };
}

export default function NewCurrencyPage() {
  return <CurrenciesScreen view="form" />;
}
