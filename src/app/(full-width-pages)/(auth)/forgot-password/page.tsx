import ForgotPasswordForm from "@/components/auth/ForgotPasswordForm";
import { Metadata } from "next";
import { getTranslations } from "next-intl/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("page-title");
  return { title: t("forgot-password") };
}

export default function ForgotPassword() {
  return <ForgotPasswordForm />;
}
