"use client";
import { useTranslations } from "next-intl";
import { Checkbox } from "@/components/ui/checkbox";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import Button from "@/components/ui/button";
import {
  AuthBackLink,
  AuthDivider,
  AuthHeading,
  AuthProviders,
} from "@/components/auth/auth-chrome";
import Link from "next/link";
import React, { useState } from "react";

import { signInFailureMessage, useSignIn } from "@/lib/api/react/useSignIn";

/**
 * `signUp` draws the *Sign up* link, and only the page can say whether there is
 * a sign-up to link to: the fork's switch and the backend's endpoint are both
 * read on the server. Off by default, so a caller that does not ask gets
 * no link to a route that answers 404.
 */
export default function SignInForm({ signUp = false }: { signUp?: boolean }) {
  const t = useTranslations("auth.signinform");

  const [isChecked, setIsChecked] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [localErrors, setLocalErrors] = useState<Record<string, string>>({});
  const { pending, error, fields, waitSeconds, submit } = useSignIn();

  /** Server-side errors win: the server is the authority on what it rejected. */
  const fieldError = (name: string) => fields[name] ?? localErrors[name];

  const messageFor = (failure: typeof error) =>
    failure ? signInFailureMessage(failure, waitSeconds, t) : null;

  const onSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    // Client-side validation is a courtesy, not a gate. The server validates
    // again and `AppError.fields` overrides anything decided here.
    const missing: Record<string, string> = {};
    if (!email.trim()) missing.email = t("email-required");
    if (!password) missing.password = t("password-required");
    setLocalErrors(missing);
    if (Object.keys(missing).length > 0) return;

    // The button is disabled while a wait runs; Enter in a field is not.
    if (waitSeconds > 0) return;

    const result = await submit({ email, password }, t("generic-failure"));
    if (result.ok) {
      // A full navigation rather than a router push: the session cookie was
      // just set by the server, and every cached answer from before it was.
      window.location.assign(result.returnTo);
    }
  };

  return (
    <div className="flex w-full flex-1 flex-col">
      <AuthBackLink label={t("back-to-dashboard")} />
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center">
        <div>
          <AuthHeading title={t("sign-in")} description={t("enter-your-email-and-password-to")} />
          <div>
            <AuthProviders google={t("sign-in-with-google")} x={t("sign-in-with-x")} />
            <AuthDivider label={t("or")} />
            <form onSubmit={onSubmit} noValidate>
              <div className="space-y-6">
                {error && (
                  <div
                    role="alert"
                    className="border-danger bg-danger-subtle text-theme-sm text-foreground rounded-panel border px-4 py-3"
                  >
                    <p>{messageFor(error)}</p>
                    {/* The spec: "Correlates this response with the
                        server log line. Quote it to support." */}
                    {error.requestId && (
                      <p className="text-theme-xs text-foreground-muted mt-1 font-mono" dir="ltr">
                        {error.requestId}
                      </p>
                    )}
                  </div>
                )}
                {/* FormField owns the label, the error association and
                    aria-invalid, so a red border always comes with an announced
                    message rather than being decoration. */}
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
                  {/* `PasswordInput`, not an `Input` with a glyph laid over it.
                      What was here was a `<span onClick>`: no role, no tab
                      stop, no accessible name and no announced state, on the
                      one page every operator sees. */}
                  <PasswordInput
                    name="password"
                    placeholder={t("enter-your-password")}
                    autoComplete="current-password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                  />
                </FormField>
                {/*
                  There is no "forgot password?" link here, and its absence is a
                  decision rather than an omission.

                  The template shipped one pointing at `/reset-password`, a route
                  that has never existed in this repo — so every visit to this
                  page prefetched a 404. Building the route instead would have
                  meant inventing the call behind it: **Quarkino has no
                  password-reset endpoint.** It has
                  `POST /auth/otp/request` and `/auth/otp/verify`, which are a
                  second way to *sign in* rather than a way to recover.

                  So recovery is a fork's screen, not the base's. A fork that has
                  the endpoint adds the link and the route beside this form; the
                  base does not guess which shape it will be.
                */}
                {/*
                  `FormField` owns the association, which a `<span>` beside a
                  bare checkbox never had: it looked like a label and was
                  nothing at all in the accessibility tree, and axe called it
                  `label · critical`. `orientation="horizontal"` is the
                  documented pairing for a control that is a mark rather than a
                  box — a 20px square under a full-width label is a layout
                  nobody chose.
                */}
                <FormField label={t("keep-me-logged-in")} orientation="horizontal">
                  <Checkbox
                    checked={isChecked}
                    onCheckedChange={(checked) => setIsChecked(checked === true)}
                  />
                </FormField>
                <div>
                  <Button
                    className="w-full"
                    size="sm"
                    type="submit"
                    loading={pending}
                    disabled={waitSeconds > 0}
                  >
                    {pending
                      ? t("signing-in")
                      : waitSeconds === 0
                        ? t("sign-in")
                        : waitSeconds >= 90
                          ? t("wait-minutes", { minutes: Math.ceil(waitSeconds / 60) })
                          : t("wait-seconds", { seconds: waitSeconds })}
                  </Button>
                </div>
              </div>
            </form>

            {signUp && (
              <div className="mt-5">
                <p className="text-foreground-muted text-center text-sm font-normal sm:text-start">
                  {t("dont-have-an-account")}{" "}
                  <Link
                    href="/signup"
                    /* Underlined **at rest**, not on hover. axe measured this
                       link at 1.26:1 against the sentence around it in light and
                       1.11:1 in dark, where the bar for colour alone is 3:1 — so
                       colour was the only thing marking it and it was not marking
                       it. A hover underline reaches neither a reader who is not
                       hovering nor one who cannot see the hue. */
                    className="text-primary-strong hover:text-primary-hover underline underline-offset-2"
                  >
                    {t("sign-up")}
                  </Link>
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
