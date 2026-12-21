import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { ExportsScreen } from "@/screens/exports/ExportsScreen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.exports");
  return { title: t("title") };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ExportsScreen view="schedule" params={{ id: decodeURIComponent(id) }} />;
}
