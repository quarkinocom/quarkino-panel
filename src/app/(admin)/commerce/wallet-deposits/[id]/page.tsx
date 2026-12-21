import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { WalletDepositsScreen } from "@/screens/wallet-deposits/WalletDepositsScreen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.wallet-deposits");
  return { title: t("title") };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <WalletDepositsScreen view="detail" params={{ id: decodeURIComponent(id) }} />;
}
