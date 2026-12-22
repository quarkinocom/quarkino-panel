import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { RolesScreen } from "@/screens/roles/RolesScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.roles");
  return { title: t("title") };
}

export default async function EditRolePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <RouteMessages namespaces={["screens.roles"]}>
      <RolesScreen view="edit" params={{ id: decodeURIComponent(id) }} />
    </RouteMessages>
  );
}
