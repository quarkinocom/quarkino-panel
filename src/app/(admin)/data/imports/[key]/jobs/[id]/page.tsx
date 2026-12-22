import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { ImportsScreen } from "@/screens/imports/ImportsScreen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.imports");
  return { title: t("title") };
}

export default async function Page({ params }: { params: Promise<{ key: string; id: string }> }) {
  const { key, id } = await params;
  return (
    <ImportsScreen
      view="preview"
      params={{ key: decodeURIComponent(key), id: decodeURIComponent(id) }}
    />
  );
}
