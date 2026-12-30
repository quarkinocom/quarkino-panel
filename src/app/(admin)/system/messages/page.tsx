import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { MessagesScreen } from "@/screens/messages/MessagesScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.messages");
  return { title: t("title") };
}

export default function Page() {
  return (
    <RouteMessages namespaces={["screens.messages"]}>
      <MessagesScreen view="list" />
    </RouteMessages>
  );
}
