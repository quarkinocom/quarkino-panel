import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { DivisionsScreen } from "@/screens/divisions/DivisionsScreen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.divisions");
  return { title: t("views.search.title") };
}

export default function FindDivisionPage() {
  return <DivisionsScreen view="search" />;
}
