import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { ReportsScreen } from "@/screens/reports/ReportsScreen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.reports");
  return { title: t("views.schedEdit.title") };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ReportsScreen view="schedEdit" params={{ id: decodeURIComponent(id) }} />;
}
