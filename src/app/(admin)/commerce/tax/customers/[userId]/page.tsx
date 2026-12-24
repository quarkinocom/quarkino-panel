import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { TaxScreen } from "@/screens/tax/TaxScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.tax");
  return { title: t("title") };
}

export default async function Page({ params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params;
  return (
    <RouteMessages namespaces={["screens.tax"]}>
      <TaxScreen view="customer" params={{ userId: decodeURIComponent(userId) }} />
    </RouteMessages>
  );
}
