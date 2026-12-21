import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { MenusScreen } from "@/screens/menus/MenusScreen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.menus");
  return { title: t("views.edit.title") };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <MenusScreen view="edit" editing params={{ id: decodeURIComponent(id) }} />;
}
