import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { TranslationScreen } from "@/screens/translation/TranslationScreen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.translation");
  return { title: t("title") };
}

export default async function RunPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <TranslationScreen view="run" params={{ id: decodeURIComponent(id) }} />;
}
