import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { PlatformScreen } from "@/screens/platform/PlatformScreen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.platform");
  return { title: t("views.record.title") };
}

export default async function Page({
  params,
}: {
  params: Promise<{ targetType: string; targetId: string }>;
}) {
  const { targetType, targetId } = await params;
  return (
    <PlatformScreen
      view="record"
      params={{
        targetType: decodeURIComponent(targetType),
        targetId: decodeURIComponent(targetId),
      }}
    />
  );
}
