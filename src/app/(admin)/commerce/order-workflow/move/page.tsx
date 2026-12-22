import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { OrderWorkflowScreen } from "@/screens/order-workflow/OrderWorkflowScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.order-workflow");
  return { title: t("views.transition.title") };
}

export default function Page() {
  return (
    <RouteMessages namespaces={["screens.order-workflow"]}>
      <OrderWorkflowScreen view="transition" />
    </RouteMessages>
  );
}
