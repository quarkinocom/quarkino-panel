import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { MyAccountScreen } from "@/screens/my-account/MyAccountScreen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.my-account");
  return { title: t("views.notifications.title") };
}

export default function MyNotificationsPage() {
  return <MyAccountScreen view="notifications" />;
}
