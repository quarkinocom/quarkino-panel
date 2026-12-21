import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { ShippingScreen } from "@/screens/shipping/ShippingScreen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.shipping");
  return { title: t("title") };
}

export default function Page() {
  return <ShippingScreen view="hub" />;
}
