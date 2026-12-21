import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { SecurityScreen } from "@/screens/security/SecurityScreen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("screens.security");
  return { title: t("views.attempts.title") };
}

export default function SignInAttemptsPage() {
  return <SecurityScreen view="attempts" />;
}
