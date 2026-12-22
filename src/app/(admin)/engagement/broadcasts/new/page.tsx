import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { BroadcastsScreen } from "@/screens/broadcasts/BroadcastsScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.broadcasts");
  return { title: t("title") };
}

export default function Page() {
  return (
    <RouteMessages namespaces={["screens.broadcasts"]}>
      <BroadcastsScreen view="form" />
    </RouteMessages>
  );
}
