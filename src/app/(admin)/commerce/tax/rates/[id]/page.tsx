import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { TaxScreen } from "@/screens/tax/TaxScreen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.tax");
  return { title: t("title") };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <TaxScreen view="rate" params={{ id: decodeURIComponent(id) }} />;
}
