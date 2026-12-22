import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { RefundAttemptsScreen } from "@/screens/refund-attempts/RefundAttemptsScreen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.refund-attempts");
  return { title: t("title") };
}

export default function Page() {
  return <RefundAttemptsScreen view="list" />;
}
