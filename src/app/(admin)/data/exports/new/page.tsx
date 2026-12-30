import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { ExportsScreen } from "@/screens/exports/ExportsScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.exports");
  return { title: t("title") };
}

export default async function NewExportPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { preset } = await searchParams;
  return (
    <RouteMessages namespaces={["screens.exports"]}>
      <ExportsScreen view="new" params={typeof preset === "string" ? { preset } : undefined} />
    </RouteMessages>
  );
}
