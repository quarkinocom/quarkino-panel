import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { LayoutTemplatesScreen } from "@/screens/layout-templates/LayoutTemplatesScreen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.layout-templates");
  return { title: t("title") };
}

export default function Page() {
  return <LayoutTemplatesScreen view="form" />;
}
