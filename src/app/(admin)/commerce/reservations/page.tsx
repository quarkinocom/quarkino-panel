import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { ReservationsScreen } from "@/screens/reservations/ReservationsScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.reservations");
  return { title: t("title") };
}

export default function Page() {
  return (
    <RouteMessages namespaces={["screens.reservations"]}>
      <ReservationsScreen view="list" />
    </RouteMessages>
  );
}
