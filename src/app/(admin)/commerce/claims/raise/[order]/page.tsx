import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { ClaimsScreen } from "@/screens/claims/ClaimsScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.claims");
  return { title: t("views.raise.title") };
}

export default async function Page({ params }: { params: Promise<{ order: string }> }) {
  const { order } = await params;
  return (
    <RouteMessages namespaces={["screens.claims"]}>
      <ClaimsScreen view="raise" params={{ order: decodeURIComponent(order) }} />
    </RouteMessages>
  );
}
