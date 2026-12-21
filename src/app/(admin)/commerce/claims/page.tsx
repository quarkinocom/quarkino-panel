import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { ClaimsScreen } from "@/screens/claims/ClaimsScreen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.claims");
  return { title: t("title") };
}

export default function Page() {
  return <ClaimsScreen view="list" />;
}
