import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { ExportsScreen } from "@/screens/exports/ExportsScreen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.exports");
  return { title: t("title") };
}

export default function Page() {
  return <ExportsScreen view="schedForm" />;
}
