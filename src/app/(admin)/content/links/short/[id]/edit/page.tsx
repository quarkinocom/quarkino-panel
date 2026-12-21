import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { LinksScreen } from "@/screens/links/LinksScreen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.links");
  return { title: t("title") };
}

export default async function EditShortLinkPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <LinksScreen view="shortLinkEdit" params={{ id: decodeURIComponent(id) }} />;
}
