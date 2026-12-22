import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { PaymentMethodsScreen } from "@/screens/payment-methods/PaymentMethodsScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.payment-methods");
  return { title: t("views.form.title") };
}

export default function NewPaymentMethodPage() {
  return (
    <RouteMessages namespaces={["screens.payment-methods"]}>
      <PaymentMethodsScreen view="form" />
    </RouteMessages>
  );
}
