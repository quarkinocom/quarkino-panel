import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { MembershipPlansScreen } from "@/screens/membership-plans/MembershipPlansScreen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.membership-plans");
  return { title: t("views.categories.title") };
}

export default function MembershipPlanCategoriesPage() {
  return <MembershipPlansScreen view="categories" />;
}
