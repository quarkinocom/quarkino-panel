import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import React from "react";

import PageBreadcrumb from "@/components/common/PageBreadcrumb";
import { DashboardGrid } from "@/components/ui/dashboard-grid";

/**
 * The fork's dashboard. Empty on purpose.
 *
 * The base ships a demo e-commerce dashboard here, and `scripts/fork.sh`
 * replaces it with this — because a dashboard is *product content*, and the
 * base has none by design. `analytics` is firm about what goes in it: the
 * panel reports, it does not compute, so these widgets are payloads the server
 * has already resolved.
 *
 * There are no strings in this file, and that is deliberate rather than lazy.
 * Copy that says "nothing here yet" would be the base putting words in a
 * fork's mouth, in a namespace the fork then has to translate twice.
 *
 * To fill it: fetch the layout through the adapter, hand the widgets to
 * `DashboardGrid`, and pass `onChange` if this product lets an operator
 * rearrange them. `/catalog/DashboardGrid` renders every state it has.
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
      <DashboardGrid widgets={[]} />
    </>
  );
}
