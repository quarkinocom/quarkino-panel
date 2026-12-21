import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { SecurityScreen } from "@/screens/security/SecurityScreen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.security");
  return { title: t("views.overview.title") };
}

export default function SecurityPage() {
  return <SecurityScreen view="overview" />;
}
