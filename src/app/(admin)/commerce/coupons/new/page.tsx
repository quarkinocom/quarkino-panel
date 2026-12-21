import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { CouponsScreen } from "@/screens/coupons/CouponsScreen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.coupons");
  return { title: t("views.form.title") };
}

export default function Page() {
  return <CouponsScreen view="form" />;
}
