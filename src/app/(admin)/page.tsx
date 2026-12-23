import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import React from "react";

import PageBreadcrumb from "@/components/common/PageBreadcrumb";
import { DashboardScreen } from "@/screens/dashboard/DashboardScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

/**
 * The dashboard: the widgets the server resolved for this operator, in the
 * arrangement it keeps for them. `analytics` is firm about it: the panel
 * reports, it does not compute.
 */
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("page-title");
  return { title: t("dashboard") };
}

export default async function DashboardPage() {
  const t = await getTranslations("page-title");
  // The page's title is its `<h1>`, and the widgets are `<h2>` under it
  //. No trail: this is the page "Home" would lead to.
  return (
    <>
      <PageBreadcrumb pageTitle={t("dashboard")} trail={false} />
      <RouteMessages namespaces={["screens.audit", "screens.dashboard"]}>
        <DashboardScreen />
      </RouteMessages>
    </>
  );
}
