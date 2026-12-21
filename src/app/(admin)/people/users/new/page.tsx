import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { UsersScreen } from "@/screens/users/UsersScreen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.users");
  return { title: t("views.form.title") };
}

export default function NewUserPage() {
  return <UsersScreen view="form" />;
}
