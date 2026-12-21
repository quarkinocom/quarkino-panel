import SignInForm from "@/components/auth/SignInForm";
import { Metadata } from "next";
import { getTranslations } from "next-intl/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("page-title");
  return { title: t("sign-in") };
}

export default function SignIn() {
  return <SignInForm />;
}
