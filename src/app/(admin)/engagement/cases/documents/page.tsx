import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { CaseDocumentsScreen } from "@/screens/case-documents/CaseDocumentsScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.case-documents");
  return { title: t("title") };
}

export default function Page() {
  return (
    <RouteMessages namespaces={["screens.case-documents"]}>
      <CaseDocumentsScreen view="list" />
    </RouteMessages>
  );
}
