"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { AuthFailure, AuthHeading, AuthScreen } from "@/components/auth/auth-chrome";
import Button from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { isAppError, type AppError } from "@/lib/api/app-error";
import { postAuth, unusable } from "@/lib/api/react/auth-request";
import { signInFailureMessage } from "@/lib/api/react/useSignIn";

/**
 * Asking for a link to set a new password.
 *
 * What it says afterwards never depends on whether the address has an account:
 * the backend does not tell, and a screen that hinted would.
 */
export default function ForgotPasswordForm() {
  const t = useTranslations("auth.password");
  const tSignIn = useTranslations("auth.signinform");
  const [email, setEmail] = React.useState("");
  const [missing, setMissing] = React.useState(false);
  const [pending, setPending] = React.useState(false);
  const [sent, setSent] = React.useState(false);
  const [error, setError] = React.useState<AppError | null>(null);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending) return;
    const address = email.trim();
    setMissing(!address);
    setError(null);
    if (!address) return;

    setPending(true);
    try {
      await postAuth("password-reset", { email: address }, tSignIn("generic-failure"));
      setSent(true);
    } catch (cause) {
      setError(isAppError(cause) ? cause : unusable(tSignIn("generic-failure")));
    }
    setPending(false);
  };

  return (
    <AuthScreen backLabel={t("back-to-sign-in")} backHref="/signin">
      {sent ? (
        <div role="status">
          <AuthHeading title={t("sent-title")} description={t("sent-description")} />
          <p className="text-foreground-muted text-sm">{t("sent-hint")}</p>
        </div>
      ) : (
        <>
          <AuthHeading title={t("forgot-title")} description={t("forgot-description")} />
          <form onSubmit={submit} noValidate>
            <div className="space-y-6">
              {error && (
                <AuthFailure
                  message={signInFailureMessage(error, error.retryAfterSeconds ?? 0, tSignIn)}
                  requestId={error.requestId}
                />
              )}
              <FormField
                label={tSignIn("email")}
                error={error?.fields?.email ?? (missing ? tSignIn("email-required") : undefined)}
                required
              >
                <Input
                  name="email"
                  type="email"
                  autoComplete="username"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                />
              </FormField>
              <Button className="w-full" size="sm" type="submit" loading={pending}>
                {t("send-link")}
              </Button>
            </div>
          </form>
        </>
      )}
    </AuthScreen>
  );
}
