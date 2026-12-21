import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { WebhooksScreen } from "@/screens/webhooks/WebhooksScreen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.webhooks");
  return { title: t("views.events.title") };
}

export default function Page() {
  return <WebhooksScreen view="events" />;
}
