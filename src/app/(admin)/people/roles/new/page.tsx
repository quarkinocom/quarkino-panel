import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { RolesScreen } from "@/screens/roles/RolesScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.roles");
  return { title: t("views.form.title") };
}

export default async function NewRolePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { from } = await searchParams;
  return (
    <RouteMessages namespaces={["screens.roles"]}>
      <RolesScreen view="form" params={typeof from === "string" ? { from } : undefined} />
    </RouteMessages>
  );
}
