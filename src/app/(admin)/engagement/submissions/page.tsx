import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { SubmissionsScreen } from "@/screens/submissions/SubmissionsScreen";
import { RouteMessages } from "@/i18n/RouteMessages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.submissions");
  return { title: t("title") };
}

export default function Page() {
  return (
    <RouteMessages namespaces={["screens.submissions"]}>
      <SubmissionsScreen view="list" />
    </RouteMessages>
  );
}
