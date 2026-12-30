import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { OrganizationsScreen } from "@/screens/organizations/OrganizationsScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.organizations");
  return { title: t("title") };
}

export default async function EditTeamPage({
  params,
}: {
  params: Promise<{ id: string; teamId: string }>;
}) {
  const { id, teamId } = await params;
  return (
    <RouteMessages namespaces={["screens.organizations"]}>
      <OrganizationsScreen
        view="teamEdit"
        params={{ id: decodeURIComponent(id), teamId: decodeURIComponent(teamId) }}
      />
    </RouteMessages>
  );
}
