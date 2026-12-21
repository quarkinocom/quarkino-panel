import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { ShippingScreen } from "@/screens/shipping/ShippingScreen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.shipping");
  return { title: t("words.edit-carrier-page") };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ShippingScreen view="carrierForm" editing params={{ id: decodeURIComponent(id) }} />;
}
