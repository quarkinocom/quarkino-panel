import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { DocumentsScreen } from "@/screens/documents/DocumentsScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.documents");
  return { title: t("title") };
}

export default function DocumentsPage() {
  return (
    <RouteMessages namespaces={["screens.documents"]}>
      <DocumentsScreen view="list" />
    </RouteMessages>
  );
}
