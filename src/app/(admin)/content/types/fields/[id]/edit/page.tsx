import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { ContentTypesScreen } from "@/screens/content-types/ContentTypesScreen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.content-types");
  return { title: t("title") };
}

export default async function EditContentFieldPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ContentTypesScreen view="fieldForm" editing params={{ id: decodeURIComponent(id) }} />;
}
