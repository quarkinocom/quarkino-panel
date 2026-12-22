import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { SecurityScreen } from "@/screens/security/SecurityScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.security");
  return { title: t("views.policies.title") };
}

export default function ThresholdsPage() {
  return (
    <RouteMessages namespaces={["screens.security"]}>
      <SecurityScreen view="policies" />
    </RouteMessages>
  );
}
