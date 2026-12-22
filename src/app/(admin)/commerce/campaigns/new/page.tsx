import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { CampaignsScreen } from "@/screens/campaigns/CampaignsScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.campaigns");
  return { title: t("title") };
}

export default function Page() {
  return (
    <RouteMessages namespaces={["screens.campaigns"]}>
      <CampaignsScreen view="form" />
    </RouteMessages>
  );
}
