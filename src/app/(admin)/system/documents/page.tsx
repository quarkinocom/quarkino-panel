import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { DocumentsScreen } from "@/screens/documents/DocumentsScreen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.documents");
  return { title: t("title") };
}

export default function DocumentsPage() {
  return <DocumentsScreen view="list" />;
}
