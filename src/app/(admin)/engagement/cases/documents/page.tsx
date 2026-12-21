import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { CaseDocumentsNote } from "@/screens/cases/CaseDocumentsNote";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.caseDocuments");
  return { title: t("title") };
}

export default function Page() {
  return <CaseDocumentsNote />;
}
