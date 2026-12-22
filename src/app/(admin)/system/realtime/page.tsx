import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { RealtimeScreen } from "@/screens/realtime/RealtimeScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.realtime");
  return { title: t("title") };
}

export default function Page() {
  return (
    <RouteMessages namespaces={["screens.realtime"]}>
      <RealtimeScreen view="overview" />
    </RouteMessages>
  );
}
