import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { ImportsScreen } from "@/screens/imports/ImportsScreen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.imports");
  return { title: t("title") };
}

export default function Page() {
  return <ImportsScreen view="list" />;
}
