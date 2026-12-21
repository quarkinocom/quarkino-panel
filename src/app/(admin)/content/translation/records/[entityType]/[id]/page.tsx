import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { TranslationScreen } from "@/screens/translation/TranslationScreen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.translation");
  return { title: t("title") };
}

export default async function RecordPage({
  params,
}: {
  params: Promise<{ entityType: string; id: string }>;
}) {
  const { entityType, id } = await params;
  return (
    <TranslationScreen
      view="record"
      params={{ entityType: decodeURIComponent(entityType), id: decodeURIComponent(id) }}
    />
  );
}
