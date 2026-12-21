import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { PaymentMethodsScreen } from "@/screens/payment-methods/PaymentMethodsScreen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.payment-methods");
  return { title: t("views.form.title") };
}

export default function NewPaymentMethodPage() {
  return <PaymentMethodsScreen view="form" />;
}
