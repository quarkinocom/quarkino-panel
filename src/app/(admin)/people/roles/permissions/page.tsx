import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { RolesScreen } from "@/screens/roles/RolesScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.roles");
  return { title: t("views.catalog.title") };
}

export default function PermissionCataloguePage() {
  return (
    <RouteMessages namespaces={["screens.roles"]}>
      <RolesScreen view="catalog" />
    </RouteMessages>
  );
}
