import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { EntriesScreen } from "@/screens/entries/EntriesScreen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.entries");
  return { title: t("views.edit.title") };
}

export default async function EditEntryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <EntriesScreen view="edit" params={{ id: decodeURIComponent(id) }} />;
}
