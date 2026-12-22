import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { SpecFormsScreen } from "@/screens/spec-forms/SpecFormsScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.spec-forms");
  return { title: t("title") };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <RouteMessages namespaces={["screens.spec-forms"]}>
      <SpecFormsScreen view="detail" params={{ id: decodeURIComponent(id) }} />
    </RouteMessages>
  );
}
