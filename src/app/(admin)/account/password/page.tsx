import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { MyAccountScreen } from "@/screens/my-account/MyAccountScreen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.my-account");
  return { title: t("views.password.title") };
}

export default function ChangePasswordPage() {
  return <MyAccountScreen view="password" />;
}
