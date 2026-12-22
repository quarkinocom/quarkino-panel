import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { MyAccountScreen } from "@/screens/my-account/MyAccountScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.my-account");
  return { title: t("title") };
}

export default function AccountPage() {
  return (
    <RouteMessages namespaces={["screens.my-account"]}>
      <MyAccountScreen view="account" />
    </RouteMessages>
  );
}
