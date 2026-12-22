import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { OrganizationsScreen } from "@/screens/organizations/OrganizationsScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.organizations");
  return { title: t("views.form.title") };
}

export default function NewOrganizationPage() {
  return (
    <RouteMessages namespaces={["screens.organizations"]}>
      <OrganizationsScreen view="form" />
    </RouteMessages>
  );
}
