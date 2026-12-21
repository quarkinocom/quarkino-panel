import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { UgcReportedScreen } from "@/screens/ugc-reported/UgcReportedScreen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.ugc-reported");
  return { title: t("title") };
}

export default function Page() {
  return <UgcReportedScreen view="list" />;
}
