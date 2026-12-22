import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { ShippingScreen } from "@/screens/shipping/ShippingScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.shipping");
  return { title: t("words.edit-carrier-page") };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <RouteMessages namespaces={["screens.shipping"]}>
      <ShippingScreen view="carrierForm" editing params={{ id: decodeURIComponent(id) }} />
    </RouteMessages>
  );
}
