import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { PeopleScreen } from "@/screens/people/PeopleScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.people");
  return { title: t("title") };
}

export default async function PersonPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <RouteMessages namespaces={["screens.people"]}>
      <PeopleScreen view="detail" params={{ id: decodeURIComponent(id) }} />
    </RouteMessages>
  );
}
