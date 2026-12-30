"use client";
import { useTranslations } from "next-intl";
import Link from "next/link";
import * as React from "react";

import {
  NewPasswordFields,
  newPasswordProblems,
  newPasswordRefusal,
  type NewPassword,
} from "@/components/auth/NewPasswordFields";
import { AuthFailure, AuthForm, AuthHeading, AuthScreen } from "@/components/auth/auth-chrome";
import Button from "@/components/ui/button";
import { isAppError, type AppError } from "@/lib/api/app-error";
import { postAuth, unusable } from "@/lib/api/react/auth-request";
import { signInFailureMessage } from "@/lib/api/react/useSignIn";

/**
 * Setting a new password from an emailed link.
 *
 * The page never holds the link's token: the panel's server does, and `hasLink`
 * is all it says. A link that is unknown, expired or already used is one
 * answer, because the backend gives one.
 */
export default function ResetPasswordForm({
  hasLink,
  minLength,
}: {
  hasLink: boolean;
  /** The least a password may have, where the backend said it. */
  minLength?: number;
}) {
  const t = useTranslations("auth.password");
  const tSignIn = useTranslations("auth.signinform");
  const [step, setStep] = React.useState<"form" | "expired" | "done">(hasLink ? "form" : "expired");
  const [password, setPassword] = React.useState<NewPassword>({ next: "", repeat: "" });
  const [local, setLocal] = React.useState<{ next?: string; repeat?: string }>({});
  const [pending, setPending] = React.useState(false);
  const [error, setError] = React.useState<AppError | null>(null);
  const refused = newPasswordRefusal(error);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending) return;
    const problems = newPasswordProblems(password);
    setLocal({
      next: problems.next && t(problems.next),
      repeat: problems.repeat && t(problems.repeat),
    });
    setError(null);
    if (problems.next || problems.repeat) return;

    setPending(true);
    try {
      await postAuth(
        "password-reset-complete",
        { password: password.next },
        tSignIn("generic-failure"),
      );
      setStep("done");
    } catch (cause) {
      const failure = isAppError(cause) ? cause : unusable(tSignIn("generic-failure"));
      if (failure.key === "auth.password_reset_invalid") setStep("expired");
      else setError(failure);
    }
    setPending(false);
  };

  return (
    <AuthScreen backLabel={t("back-to-sign-in")} backHref="/signin">
      {step === "form" && (
        <>
          <AuthHeading title={t("new-password")} description={t("reset-description")} />
          <AuthForm onSubmit={submit}>
            {error && !refused && (
              <AuthFailure
                message={signInFailureMessage(error, error.retryAfterSeconds ?? 0, tSignIn)}
                requestId={error.requestId}
              />
            )}
            <NewPasswordFields
              value={password}
              onChange={setPassword}
              minLength={minLength}
              errors={{ next: refused ?? local.next, repeat: local.repeat }}
            />
            <Button className="w-full" size="sm" type="submit" loading={pending}>
              {t("save")}
            </Button>
          </AuthForm>
        </>
      )}
      {step === "expired" && (
        <div role="status">
          <AuthHeading title={t("expired-title")} description={t("expired-description")} />
          <Button asChild className="w-full" size="sm">
            <Link href="/forgot-password">{t("new-link")}</Link>
          </Button>
        </div>
      )}
      {step === "done" && (
        <div role="status">
          <AuthHeading title={t("done-title")} description={t("done-description")} />
          <Button asChild className="w-full" size="sm">
            <Link href="/signin">{tSignIn("sign-in")}</Link>
          </Button>
        </div>
      )}
    </AuthScreen>
  );
}
