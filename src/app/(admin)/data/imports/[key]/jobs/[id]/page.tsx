import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { ImportsScreen } from "@/screens/imports/ImportsScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.imports");
  return { title: t("title") };
}

export default async function Page({ params }: { params: Promise<{ key: string; id: string }> }) {
  const { key, id } = await params;
  return (
    <RouteMessages namespaces={["screens.imports"]}>
      <ImportsScreen
        view="preview"
        params={{ key: decodeURIComponent(key), id: decodeURIComponent(id) }}
      />
    </RouteMessages>
  );
}
