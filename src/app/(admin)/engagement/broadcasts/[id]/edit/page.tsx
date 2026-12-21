import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { BroadcastsScreen } from "@/screens/broadcasts/BroadcastsScreen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.broadcasts");
  return { title: t("title") };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <BroadcastsScreen view="form" editing params={{ id: decodeURIComponent(id) }} />;
}
