import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { EntriesScreen } from "@/screens/entries/EntriesScreen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.entries");
  return { title: t("views.trash.title") };
}

export default function EntriesTrashPage() {
  return <EntriesScreen view="trash" />;
}
