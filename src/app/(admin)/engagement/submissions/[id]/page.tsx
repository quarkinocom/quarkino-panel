import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { SubmissionsScreen } from "@/screens/submissions/SubmissionsScreen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.submissions");
  return { title: t("title") };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <SubmissionsScreen view="detail" params={{ id: decodeURIComponent(id) }} />;
}
