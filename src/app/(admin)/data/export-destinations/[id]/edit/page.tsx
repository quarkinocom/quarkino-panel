import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { ExportDestinationsScreen } from "@/screens/export-destinations/ExportDestinationsScreen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.export-destinations");
  return { title: t("title") };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ExportDestinationsScreen view="edit" editing params={{ id: decodeURIComponent(id) }} />;
}
