import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { MenusScreen } from "@/screens/menus/MenusScreen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.menus");
  return { title: t("views.form.title") };
}

export default function Page() {
  return <MenusScreen view="form" />;
}
