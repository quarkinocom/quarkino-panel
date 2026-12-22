import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { SpecFormsScreen } from "@/screens/spec-forms/SpecFormsScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.spec-forms");
  return { title: t("views.form.title") };
}

export default function Page() {
  return (
    <RouteMessages namespaces={["screens.spec-forms"]}>
      <SpecFormsScreen view="form" />
    </RouteMessages>
  );
}
