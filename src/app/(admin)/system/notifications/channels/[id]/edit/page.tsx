import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { NotificationsScreen } from "@/screens/notifications/NotificationsScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.notifications");
  return { title: t("views.channelEdit.title") };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <RouteMessages namespaces={["screens.notification-groups", "screens.notifications"]}>
      <NotificationsScreen view="channelEdit" params={{ id: decodeURIComponent(id) }} />
    </RouteMessages>
  );
}
