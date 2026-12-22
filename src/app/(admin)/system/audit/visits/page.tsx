import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { AuditScreen } from "@/screens/audit/AuditScreen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.audit");
  return { title: t("title") };
}

export default function Page() {
  return <AuditScreen view="visits" />;
}
