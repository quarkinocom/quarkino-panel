import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { LayoutTemplatesScreen } from "@/screens/layout-templates/LayoutTemplatesScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.layout-templates");
  return { title: t("title") };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <RouteMessages namespaces={["screens.layout-templates"]}>
      <LayoutTemplatesScreen view="detail" params={{ id: decodeURIComponent(id) }} />
    </RouteMessages>
  );
}
