import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { SecurityScreen } from "@/screens/security/SecurityScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.security");
  return { title: t("views.block.title") };
}

export default async function BlockedAddressPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <RouteMessages namespaces={["screens.security"]}>
      <SecurityScreen view="block" params={{ id: decodeURIComponent(id) }} />
    </RouteMessages>
  );
}
