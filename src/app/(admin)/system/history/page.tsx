import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { PlatformScreen } from "@/screens/platform/PlatformScreen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.platform");
  return { title: t("views.history.title") };
}

export default function Page() {
  return <PlatformScreen view="history" />;
}
