import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { ExportDestinationsScreen } from "@/screens/export-destinations/ExportDestinationsScreen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.export-destinations");
  return { title: t("title") };
}

export default function Page() {
  return <ExportDestinationsScreen view="list" />;
}
