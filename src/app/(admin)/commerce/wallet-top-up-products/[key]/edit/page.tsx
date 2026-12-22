import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { WalletTopUpsScreen } from "@/screens/wallet-top-ups/WalletTopUpsScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.wallet-top-ups");
  return { title: t("title") };
}

export default async function Page({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  return (
    <RouteMessages namespaces={["screens.wallet-top-ups"]}>
      <WalletTopUpsScreen view="edit" editing params={{ key: decodeURIComponent(key) }} />
    </RouteMessages>
  );
}
