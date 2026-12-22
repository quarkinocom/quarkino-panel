import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { SpecFormsScreen } from "@/screens/spec-forms/SpecFormsScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.spec-forms");
  return { title: t("views.keyForm.title") };
}

export default async function NewKeyPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const { group } = await searchParams;
  return (
    <RouteMessages namespaces={["screens.spec-forms"]}>
      <SpecFormsScreen
        view="keyForm"
        params={{ id: decodeURIComponent(id), ...(typeof group === "string" ? { group } : {}) }}
      />
    </RouteMessages>
  );
}
