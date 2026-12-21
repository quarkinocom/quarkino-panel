import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { ReportsScreen } from "@/screens/reports/ReportsScreen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.reports");
  return { title: t("views.report.title") };
}

export default async function Page({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  return <ReportsScreen view="report" params={{ key: decodeURIComponent(key) }} />;
}
