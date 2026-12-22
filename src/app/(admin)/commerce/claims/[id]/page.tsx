import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { ClaimsScreen } from "@/screens/claims/ClaimsScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.claims");
  return { title: t("title") };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <RouteMessages namespaces={["screens.claims"]}>
      <ClaimsScreen view="detail" params={{ id: decodeURIComponent(id) }} />
    </RouteMessages>
  );
}
