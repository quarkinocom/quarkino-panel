import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { FormsScreen } from "@/screens/forms/FormsScreen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.forms");
  return { title: t("title") };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <FormsScreen view="field" editing params={{ id: decodeURIComponent(id) }} />;
}
