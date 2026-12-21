import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { InstanceScreen } from "@/screens/instance/InstanceScreen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.instance");
  return { title: t("title") };
}

export default function InstancePage() {
  return <InstanceScreen view="overview" />;
}
