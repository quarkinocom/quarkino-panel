import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { UsersScreen } from "@/screens/users/UsersScreen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.users");
  return { title: t("views.privacy.title") };
}

export default function PrivacyRequestsPage() {
  return <UsersScreen view="privacy" />;
}
