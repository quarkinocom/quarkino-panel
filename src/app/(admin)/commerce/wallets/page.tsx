import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { WalletsScreen } from "@/screens/wallets/WalletsScreen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.wallets");
  return { title: t("title") };
}

export default function Page() {
  return <WalletsScreen view="list" />;
}
