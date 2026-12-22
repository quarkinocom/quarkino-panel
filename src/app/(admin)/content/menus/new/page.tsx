import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { MenusScreen } from "@/screens/menus/MenusScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.menus");
  return { title: t("views.form.title") };
}

export default function Page() {
  return (
    <RouteMessages namespaces={["screens.menus"]}>
      <MenusScreen view="form" />
    </RouteMessages>
  );
}
