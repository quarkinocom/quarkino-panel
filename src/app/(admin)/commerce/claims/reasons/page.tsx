import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { ClaimsScreen } from "@/screens/claims/ClaimsScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.claims");
  return { title: t("views.reasons.title") };
}

export default function Page() {
  return (
    <RouteMessages namespaces={["screens.claims"]}>
      <ClaimsScreen view="reasons" />
    </RouteMessages>
  );
}
