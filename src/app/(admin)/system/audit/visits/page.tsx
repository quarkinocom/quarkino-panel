import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { AuditScreen } from "@/screens/audit/AuditScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.audit");
  return { title: t("title") };
}

export default function Page() {
  return (
    <RouteMessages namespaces={["screens.audit"]}>
      <AuditScreen view="visits" />
    </RouteMessages>
  );
}
