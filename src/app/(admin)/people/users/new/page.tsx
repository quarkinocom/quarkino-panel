import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { UsersScreen } from "@/screens/users/UsersScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.users");
  return { title: t("views.form.title") };
}

export default function NewUserPage() {
  return (
    <RouteMessages namespaces={["screens.users"]}>
      <UsersScreen view="form" />
    </RouteMessages>
  );
}
