import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { SecurityScreen } from "@/screens/security/SecurityScreen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.security");
  return { title: t("views.block.title") };
}

export default async function BlockedAddressPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <SecurityScreen view="block" params={{ id: decodeURIComponent(id) }} />;
}
