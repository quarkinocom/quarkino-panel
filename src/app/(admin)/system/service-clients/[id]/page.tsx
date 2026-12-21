import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { ServiceClientsScreen } from "@/screens/service-clients/ServiceClientsScreen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.service-clients");
  return { title: t("title") };
}

export default async function ServiceClientPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ServiceClientsScreen view="detail" params={{ id: decodeURIComponent(id) }} />;
}
