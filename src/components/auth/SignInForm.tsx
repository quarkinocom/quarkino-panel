"use client";
import { useTranslations } from "next-intl";
import Link from "next/link";
import * as React from "react";

import { TwoFactorForm } from "@/components/auth/TwoFactorForm";
import { AuthBackLink, AuthFailure, AuthForm, AuthHeading } from "@/components/auth/auth-chrome";
import { Alert } from "@/components/ui/alert";
import Button from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { supportsPasskeys } from "@/lib/api/react/passkey";
import { takeSessionEnded } from "@/lib/api/react/session-ended";
import { signInFailureMessage, signInWaitLabel, useSignIn } from "@/lib/api/react/useSignIn";

/**
 * Signing in: the email and password, and the second step where one is owed.
 *
 * There is no "keep me signed in". The template drew one that did nothing, and
 * how long a session lasts is the backend's setting rather than a choice made
 * here.
 */
export default function SignInForm() {
  const t = useTranslations("auth.signinform");

  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [localErrors, setLocalErrors] = React.useState<Record<string, string>>({});
  const signIn = useSignIn();
  // Read after mounting: the server cannot know, and the first paint must match it.
  const [ended, setEnded] = React.useState<string | boolean>(false);
  // Deferred and cancelled on unmount, so a double-run effect reads the note once.
  React.useEffect(() => {
    const timer = window.setTimeout(() => setEnded(takeSessionEnded()));
    return () => window.clearTimeout(timer);
  }, []);
  const {
    step,
    pending,
    checking,
    error,
    fields,
    waitSeconds,
    submit,
    submitCode,
    submitPasskey,
    restart,
  } = signIn;

  /** Server-side errors win: the server is the authority on what it rejected. */
  const fieldError = (name: string) => fields[name] ?? localErrors[name];

  const failure = error && (
    <AuthFailure
      message={signInFailureMessage(error, waitSeconds, t)}
      requestId={error.requestId}
    />
  );

  /**
   * A full navigation rather than a router push: the session cookie was just
   * set by the server, and every cached answer from before it is wrong.
   */
  const leaveFor = (returnTo: string | null) => {
    if (returnTo !== null) window.location.assign(returnTo);
  };

  const onSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    // Client-side validation is a courtesy, not a gate. The server validates
    // again and `AppError.fields` overrides anything decided here.
    const missing: Record<string, string> = {};
    if (!email.trim()) missing.email = t("email-required");
    if (!password) missing.password = t("password-required");
    setLocalErrors(missing);
    if (Object.keys(missing).length > 0) return;

    // The button is disabled while a wait runs or a request is out; Enter in a
    // field is not.
    if (pending || waitSeconds > 0) return;

    leaveFor(await submit({ email: email.trim(), password }, t("generic-failure")));
  };

  if (step === "two-factor") {
    return (
      <TwoFactorForm
        failure={failure}
        pending={pending}
        waitSeconds={waitSeconds}
        onSubmit={async (code) => leaveFor(await submitCode(code, t("generic-failure")))}
        onPasskey={
          supportsPasskeys()
            ? async () => leaveFor(await submitPasskey(t("generic-failure")))
            : undefined
        }
        onBack={() => {
          setPassword("");
          restart();
        }}
      />
    );
  }

  return (
    <div className="flex w-full flex-1 flex-col">
      <AuthBackLink label={t("back-to-dashboard")} />
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center">
        <AuthHeading title={t("sign-in")} description={t("enter-your-email-and-password-to")} />
        <AuthForm onSubmit={onSubmit}>
          {failure ||
            (ended && (
              <Alert
                variant="info"
                title={t("session-ended-title")}
                message={typeof ended === "string" ? ended : t("session-ended-body")}
              />
            ))}
          {/* FormField owns the label, the error association and aria-invalid,
                so a red border always comes with an announced message rather
                than being decoration. */}
          <FormField label={t("email")} error={fieldError("email")} required>
            <Input
              name="email"
              placeholder="you@example.com"
              type="email"
              autoComplete="username"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </FormField>
          <FormField label={t("password")} error={fieldError("password")} required>
            <PasswordInput
              name="password"
              placeholder={t("enter-your-password")}
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </FormField>
          <Button asChild variant="ghost" size="sm">
            <Link href="/forgot-password">{t("forgot-password")}</Link>
          </Button>
          <Button
            className="w-full"
            size="sm"
            type="submit"
            loading={pending}
            disabled={waitSeconds > 0}
          >
            {checking
              ? t("checking")
              : pending
                ? t("signing-in")
                : (signInWaitLabel(waitSeconds, t) ?? t("sign-in"))}
          </Button>
        </AuthForm>
      </div>
    </div>
  );
}
