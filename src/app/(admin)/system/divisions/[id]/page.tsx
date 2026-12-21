import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { DivisionsScreen } from "@/screens/divisions/DivisionsScreen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.divisions");
  return { title: t("title") };
}

export default async function DivisionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <DivisionsScreen view="detail" params={{ id: decodeURIComponent(id) }} />;
}
