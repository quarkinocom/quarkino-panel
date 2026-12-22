import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { ShippingScreen } from "@/screens/shipping/ShippingScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.shipping");
  return { title: t("views.carrierForm.title") };
}

export default function Page() {
  return (
    <RouteMessages namespaces={["screens.shipping"]}>
      <ShippingScreen view="carrierForm" />
    </RouteMessages>
  );
}
