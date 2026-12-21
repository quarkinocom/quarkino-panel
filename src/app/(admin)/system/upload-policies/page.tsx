import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { UploadPoliciesScreen } from "@/screens/upload-policies/UploadPoliciesScreen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.upload-policies");
  return { title: t("title") };
}

export default function UploadPoliciesPage() {
  return <UploadPoliciesScreen view="list" />;
}
