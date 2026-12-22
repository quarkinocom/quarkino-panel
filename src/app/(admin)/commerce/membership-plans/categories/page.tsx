import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { MembershipPlansScreen } from "@/screens/membership-plans/MembershipPlansScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.membership-plans");
  return { title: t("views.categories.title") };
}

export default function MembershipPlanCategoriesPage() {
  return (
    <RouteMessages namespaces={["screens.membership-plans"]}>
      <MembershipPlansScreen view="categories" />
    </RouteMessages>
  );
}
