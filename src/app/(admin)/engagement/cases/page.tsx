import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { CasesScreen } from "@/screens/cases/CasesScreen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.cases");
  return { title: t("title") };
}

export default function Page() {
  return <CasesScreen view="list" />;
}
