import SignUpForm from "@/components/auth/SignUpForm";
import { signUpOffer } from "@/lib/api/session/sign-up";
import { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("page-title");
  return { title: t("sign-up") };
}

/**
 * Absent, not inert, wherever the fork has not switched registration on or the
 * backend cannot answer it. `src/config/auth.ts` has the argument.
 */
export default async function SignUp() {
  const offer = await signUpOffer();
  if (!offer) notFound();
  return <SignUpForm agreement={offer} />;
}
