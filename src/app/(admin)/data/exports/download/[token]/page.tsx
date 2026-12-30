import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { ExportsScreen } from "@/screens/exports/ExportsScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.exports");
  return { title: t("views.dlPreparing.title") };
}

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return (
    <RouteMessages namespaces={["screens.exports"]}>
      <ExportsScreen view="dlPreparing" params={{ token: decodeURIComponent(token) }} />
    </RouteMessages>
  );
}
