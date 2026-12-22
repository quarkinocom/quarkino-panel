import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { InstanceScreen } from "@/screens/instance/InstanceScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.instance");
  return { title: t("title") };
}

export default function InstancePage() {
  return (
    <RouteMessages namespaces={["screens.instance"]}>
      <InstanceScreen view="overview" />
    </RouteMessages>
  );
}
