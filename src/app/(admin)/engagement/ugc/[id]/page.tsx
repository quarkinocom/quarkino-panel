import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { UgcScreen } from "@/screens/ugc/UgcScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.ugc");
  return { title: t("title") };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <RouteMessages namespaces={["screens.ugc"]}>
      <UgcScreen view="detail" params={{ id: decodeURIComponent(id) }} />
    </RouteMessages>
  );
}
