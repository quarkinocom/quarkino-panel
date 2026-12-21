import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { MediaScreen } from "@/screens/media/MediaScreen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.media");
  return { title: t("title") };
}

export default async function DescribeMediaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <MediaScreen view="describe" params={{ id: decodeURIComponent(id) }} />;
}
