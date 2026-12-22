import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { DocumentsScreen } from "@/screens/documents/DocumentsScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

interface Props {
  params: Promise<{ key: string; version: string }>;
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.documents");
  return { title: t("title") };
}

export default async function VersionPage({ params }: Props) {
  const { key, version } = await params;
  return (
    <RouteMessages namespaces={["screens.documents"]}>
      <DocumentsScreen
        view="version"
        params={{ key: decodeURIComponent(key), version: decodeURIComponent(version) }}
      />
    </RouteMessages>
  );
}
