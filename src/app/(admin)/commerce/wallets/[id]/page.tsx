import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { WalletsScreen } from "@/screens/wallets/WalletsScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.wallets");
  return { title: t("title") };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <RouteMessages namespaces={["screens.wallets"]}>
      <WalletsScreen view="wallet" params={{ id: decodeURIComponent(id) }} />
    </RouteMessages>
  );
}
