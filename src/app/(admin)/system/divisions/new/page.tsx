import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { DivisionsScreen } from "@/screens/divisions/DivisionsScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.divisions");
  return { title: t("views.form.title") };
}

export default async function NewDivisionPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { parent } = await searchParams;
  return (
    <RouteMessages namespaces={["screens.divisions"]}>
      <DivisionsScreen view="form" params={typeof parent === "string" ? { parent } : undefined} />
    </RouteMessages>
  );
}
