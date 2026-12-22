import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { RefundAttemptsScreen } from "@/screens/refund-attempts/RefundAttemptsScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.refund-attempts");
  return { title: t("title") };
}

export default function Page() {
  return (
    <RouteMessages namespaces={["screens.refund-attempts"]}>
      <RefundAttemptsScreen view="list" />
    </RouteMessages>
  );
}
