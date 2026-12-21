import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { CampaignsScreen } from "@/screens/campaigns/CampaignsScreen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.campaigns");
  return { title: t("title") };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <CampaignsScreen view="edit" editing params={{ id: decodeURIComponent(id) }} />;
}
