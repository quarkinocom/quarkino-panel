import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { ProfileFieldsScreen } from "@/screens/profile-fields/ProfileFieldsScreen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.profile-fields");
  return { title: t("title") };
}

export default function ProfileFieldsPage() {
  return <ProfileFieldsScreen view="list" />;
}
