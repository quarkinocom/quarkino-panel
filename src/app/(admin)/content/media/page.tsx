import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { MediaScreen } from "@/screens/media/MediaScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.media");
  return { title: t("title") };
}

export default function MediaPage() {
  return (
    <RouteMessages namespaces={["screens.media"]}>
      <MediaScreen view="list" />
    </RouteMessages>
  );
}
