import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { OrganizationsScreen } from "@/screens/organizations/OrganizationsScreen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.organizations");
  return { title: t("views.form.title") };
}

export default function NewOrganizationPage() {
  return <OrganizationsScreen view="form" />;
}
