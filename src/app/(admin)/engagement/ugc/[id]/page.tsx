import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { UgcScreen } from "@/screens/ugc/UgcScreen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.ugc");
  return { title: t("title") };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <UgcScreen view="detail" params={{ id: decodeURIComponent(id) }} />;
}
