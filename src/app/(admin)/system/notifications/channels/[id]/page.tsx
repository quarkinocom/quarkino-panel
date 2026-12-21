import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { NotificationsScreen } from "@/screens/notifications/NotificationsScreen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.notifications");
  return { title: t("title") };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <NotificationsScreen view="channel" params={{ id: decodeURIComponent(id) }} />;
}
