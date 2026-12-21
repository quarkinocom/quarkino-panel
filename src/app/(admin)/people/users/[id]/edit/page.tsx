import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { UsersScreen } from "@/screens/users/UsersScreen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.users");
  return { title: t("title") };
}

export default async function EditUserPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <UsersScreen view="edit" params={{ id: decodeURIComponent(id) }} />;
}
