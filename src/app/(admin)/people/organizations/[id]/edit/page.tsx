import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { OrganizationsScreen } from "@/screens/organizations/OrganizationsScreen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.organizations");
  return { title: t("title") };
}

export default async function EditOrganizationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <OrganizationsScreen view="edit" editing params={{ id: decodeURIComponent(id) }} />;
}
