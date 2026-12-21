import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { NotificationsScreen } from "@/screens/notifications/NotificationsScreen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.notifications");
  return { title: t("views.template.title") };
}

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ key: string; channelKind: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { key, channelKind } = await params;
  const { audience, locale } = await searchParams;
  return (
    <NotificationsScreen
      view="template"
      params={{
        key: decodeURIComponent(key),
        channelKind: decodeURIComponent(channelKind),
        ...(typeof audience === "string" ? { audience } : {}),
        ...(typeof locale === "string" ? { locale } : {}),
      }}
    />
  );
}
