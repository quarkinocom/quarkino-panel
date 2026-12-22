import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { ContentTypesScreen } from "@/screens/content-types/ContentTypesScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.content-types");
  return { title: t("title") };
}

export default async function ContentTypeSettingsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <RouteMessages namespaces={["screens.content-types"]}>
      <ContentTypesScreen view="settings" editing params={{ id: decodeURIComponent(id) }} />
    </RouteMessages>
  );
}
