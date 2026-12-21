import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { OrderWorkflowScreen } from "@/screens/order-workflow/OrderWorkflowScreen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.order-workflow");
  return { title: t("views.transition.title") };
}

export default function Page() {
  return <OrderWorkflowScreen view="transition" />;
}
