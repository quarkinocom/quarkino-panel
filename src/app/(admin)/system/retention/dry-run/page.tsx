import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { RetentionScreen } from "@/screens/retention/RetentionScreen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.retention");
  return { title: t("views.dry.title") };
}

export default function Page() {
  return <RetentionScreen view="dry" />;
}
