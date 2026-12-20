import SignInForm from "@/components/auth/SignInForm";
import { signUpOffer } from "@/lib/api/session/sign-up";
import { Metadata } from "next";
import { getTranslations } from "next-intl/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("page-title");
  return { title: t("sign-in") };
}

export default async function SignIn() {
  // The *Sign up* link is drawn only where `/signup` is there to follow.
  return <SignInForm signUp={(await signUpOffer()) !== null} />;
}
