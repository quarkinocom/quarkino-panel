import ResetPasswordForm from "@/components/auth/ResetPasswordForm";
import { PASSWORD_RESET_COOKIE } from "@/lib/api/session/cookies";
import { passwordLength } from "@/lib/api/session/password-length";
import { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("page-title");
  return { title: t("reset-password") };
}

/**
 * Where a reset link ends up, once its token is out of the address. Opened
 * with no link behind it, it says the link is no longer good.
 */
export default async function ResetPassword() {
  const hasLink = Boolean((await cookies()).get(PASSWORD_RESET_COOKIE)?.value);
  return <ResetPasswordForm hasLink={hasLink} minLength={await passwordLength()} />;
}
