import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { ProfileFieldsScreen } from "@/screens/profile-fields/ProfileFieldsScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.profile-fields");
  return { title: t("title") };
}

export default async function EditProfileFieldPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <RouteMessages namespaces={["screens.profile-fields"]}>
      <ProfileFieldsScreen view="edit" editing params={{ id: decodeURIComponent(id) }} />
    </RouteMessages>
  );
}
