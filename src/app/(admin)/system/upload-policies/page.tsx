import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { UploadPoliciesScreen } from "@/screens/upload-policies/UploadPoliciesScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.upload-policies");
  return { title: t("title") };
}

export default function UploadPoliciesPage() {
  return (
    <RouteMessages namespaces={["screens.upload-policies"]}>
      <UploadPoliciesScreen view="list" />
    </RouteMessages>
  );
}
