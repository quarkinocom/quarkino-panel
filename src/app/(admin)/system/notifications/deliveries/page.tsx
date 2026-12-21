import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { NotificationsScreen } from "@/screens/notifications/NotificationsScreen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.notifications");
  return { title: t("views.deliveries.title") };
}

export default function Page() {
  return <NotificationsScreen view="deliveries" />;
}
