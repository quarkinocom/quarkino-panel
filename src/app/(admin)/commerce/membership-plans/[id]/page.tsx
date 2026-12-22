import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { MembershipPlansScreen } from "@/screens/membership-plans/MembershipPlansScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.membership-plans");
  return { title: t("title") };
}

export default async function MembershipPlanPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <RouteMessages namespaces={["screens.membership-plans"]}>
      <MembershipPlansScreen view="plan" params={{ id: decodeURIComponent(id) }} />
    </RouteMessages>
  );
}
