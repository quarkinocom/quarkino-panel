import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { CouponsScreen } from "@/screens/coupons/CouponsScreen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.coupons");
  return { title: t("title") };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <CouponsScreen view="edit" editing params={{ id: decodeURIComponent(id) }} />;
}
