import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { NewsletterScreen } from "@/screens/newsletter/NewsletterScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.newsletter");
  return { title: t("title") };
}

export default function Page() {
  return (
    <RouteMessages namespaces={["screens.newsletter"]}>
      <NewsletterScreen view="list" />
    </RouteMessages>
  );
}
