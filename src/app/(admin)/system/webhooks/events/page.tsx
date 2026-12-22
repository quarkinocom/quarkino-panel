import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { WebhooksScreen } from "@/screens/webhooks/WebhooksScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.webhooks");
  return { title: t("views.events.title") };
}

export default function Page() {
  return (
    <RouteMessages namespaces={["screens.webhooks"]}>
      <WebhooksScreen view="events" />
    </RouteMessages>
  );
}
