import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { FormsScreen } from "@/screens/forms/FormsScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.forms");
  return { title: t("title") };
}

export default function Page() {
  return (
    <RouteMessages namespaces={["screens.forms"]}>
      <FormsScreen view="fields" />
    </RouteMessages>
  );
}
