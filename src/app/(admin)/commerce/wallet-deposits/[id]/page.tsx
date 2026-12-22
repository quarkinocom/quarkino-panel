import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { WalletDepositsScreen } from "@/screens/wallet-deposits/WalletDepositsScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.wallet-deposits");
  return { title: t("title") };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <RouteMessages namespaces={["screens.wallet-deposits"]}>
      <WalletDepositsScreen view="detail" params={{ id: decodeURIComponent(id) }} />
    </RouteMessages>
  );
}
