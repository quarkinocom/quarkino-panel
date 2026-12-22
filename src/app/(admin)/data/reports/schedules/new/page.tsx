import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { ReportsScreen } from "@/screens/reports/ReportsScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.reports");
  return { title: t("views.schedForm.title") };
}

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { report } = await searchParams;
  return (
    <RouteMessages namespaces={["screens.reports"]}>
      <ReportsScreen
        view="schedForm"
        params={typeof report === "string" ? { report } : undefined}
      />
    </RouteMessages>
  );
}
