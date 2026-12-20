"use client";
import { useTranslations } from "next-intl";
import { Checkbox } from "@/components/ui/checkbox";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import {
  AuthBackLink,
  AuthDivider,
  AuthHeading,
  AuthProviders,
} from "@/components/auth/auth-chrome";
import Button from "@/components/ui/button";
import Link from "next/link";
import React, { useState } from "react";

import { signInFailureMessage, useSignIn } from "@/lib/api/react/useSignIn";

/** The two documents the agreement names, from `src/config/auth.ts`. */
export interface SignUpAgreement {
  termsUrl: string;
  privacyUrl: string;
}

/**
 * The input names are the backend's field names, so an `AppError.fields` the
 * server sends lands on the input it names with no table between them.
 */
const FIELDS = ["firstName", "lastName", "email", "password"] as const;

export default function SignUpForm({ agreement }: { agreement: SignUpAgreement }) {
  const t = useTranslations("auth.signupform");
  const tIn = useTranslations("auth.signinform");

  const [isChecked, setIsChecked] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const { pending, error, fields, waitSeconds, submit } = useSignIn("/api/auth/register");

  /**
   * The server's word on a field wins over the form's own. A 409 is the backend's
   * *"User already exists"*, and the spec names no code for it, so it is read
   * off the status and said beside the email rather than above the form.
   * Registration cannot avoid saying that an address is taken; the
   * enumeration defence for that is the backend's rate limit, and the words
   * here point at signing in rather than at the account.
   */
  const conflict = error?.status === 409;
  const fieldError = (name: string) =>
    (conflict && name === "email" ? t("email-in-use") : undefined) ?? fields[name] ?? errors[name];
  // A refusal that names its fields is said beside them, and above the form
  // only as a pointer to them: the backend's own sentence for a 400 is English,
  // and it is already said, better, where it applies.
  const failure =
    !error || conflict
      ? null
      : error.fields
        ? tIn("check-the-form")
        : signInFailureMessage(error, waitSeconds, tIn);

  /**
   * Nothing a person typed reaches the address bar, and nothing is lost when
   * the server refuses it.
   *
   * The form had no `method` and no handler, so pressing *Sign up* submitted it
   * by GET to its own address: `/signup?fname=…&lname=…&email=…`, which then
   * sits in the history, the server's access log and the next request's
   * `Referer`. `method="post"` covers the moment before hydration, when this
   * handler does not exist yet; the handler covers every moment after it, and
   * sends the four fields to the panel's own `/api/auth/register`, which is
   * the only thing that talks to the backend. The inputs are
   * uncontrolled, so a refusal leaves every value where it was typed.
   */
  const onSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const { elements } = event.currentTarget;
    const valueOf = (name: string) =>
      (elements.namedItem(name) as HTMLInputElement | null)?.value ?? "";
    const filled = (name: string) => valueOf(name).trim() !== "";

    const missing: Record<string, string> = {};
    if (!filled("firstName")) missing.firstName = t("first-name-required");
    if (!filled("lastName")) missing.lastName = t("last-name-required");
    if (!filled("email")) missing.email = t("email-required");
    if (!valueOf("password")) missing.password = t("password-required");
    // The label says the agreement is required, and until now nothing did:
    // the button submitted with the box empty. Said through `FormField` rather
    // than by disabling the button, which would leave somebody looking at a
    // control that will not press and no sentence saying why.
    if (!isChecked) missing.terms = t("terms-required");
    setErrors(missing);
    if (Object.keys(missing).length > 0 || pending || waitSeconds > 0) return;

    const registration = Object.fromEntries(
      FIELDS.map((name) => [name, name === "password" ? valueOf(name) : valueOf(name).trim()]),
    );
    const result = await submit(registration, tIn("generic-failure"));
    // A registration is a sign-in: the session cookie was just set, so a full
    // navigation rather than a router push, as the sign-in form does.
    if (result.ok) window.location.assign(result.returnTo);
  };

  /** A document the agreement names, opened beside the form rather than over it. */
  const agreementLink = (href: string) =>
    function AgreementLink(chunks: React.ReactNode) {
      return (
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary-strong hover:text-primary-hover underline underline-offset-2"
        >
          {chunks}
          <span className="sr-only"> {t("opens-in-new-tab")}</span>
        </a>
      );
    };

  return (
    <div className="no-scrollbar flex w-full flex-1 flex-col overflow-y-auto">
      <AuthBackLink label={t("back-to-dashboard")} />
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center">
        <div>
          <AuthHeading title={t("sign-up")} description={t("enter-your-email-and-password-to")} />
          <div>
            <AuthProviders google={t("sign-up-with-google")} x={t("sign-up-with-x")} />
            <AuthDivider label={t("or")} />
            <form method="post" onSubmit={onSubmit} noValidate>
              <div className="space-y-5">
                {failure && (
                  <div
                    role="alert"
                    className="border-danger bg-danger-subtle text-theme-sm text-foreground rounded-panel border px-4 py-3"
                  >
                    <p>{failure}</p>
                    {error?.requestId && (
                      <p className="text-theme-xs text-foreground-muted mt-1 font-mono" dir="ltr">
                        {error.requestId}
                      </p>
                    )}
                  </div>
                )}
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  {/*
                    `FormField` rather than a `<Label>` with no `htmlFor`. The
                    ids were on the inputs and nothing pointed at them, so
                    `input.labels[0]` was null on all three and the only name
                    they had was a placeholder — which disappears the moment
                    somebody types.
                  */}
                  <FormField
                    label={t("first-name")}
                    error={fieldError("firstName")}
                    required
                    className="sm:col-span-1"
                  >
                    <Input
                      type="text"
                      name="firstName"
                      autoComplete="given-name"
                      placeholder={t("enter-your-first-name")}
                    />
                  </FormField>
                  <FormField
                    label={t("last-name")}
                    error={fieldError("lastName")}
                    required
                    className="sm:col-span-1"
                  >
                    <Input
                      type="text"
                      name="lastName"
                      autoComplete="family-name"
                      placeholder={t("enter-your-last-name")}
                    />
                  </FormField>
                </div>
                <FormField label={t("email")} error={fieldError("email")} required>
                  <Input
                    type="email"
                    name="email"
                    autoComplete="email"
                    placeholder={t("enter-your-email")}
                  />
                </FormField>
                <FormField label={t("password")} error={fieldError("password")} required>
                  {/* The second of the three hand-rolled copies of this, and
                      the same `<span onClick>` as the sign-in page: no role, no
                      tab stop, no name, no announced state. */}
                  <PasswordInput
                    name="password"
                    placeholder={t("enter-your-password")}
                    autoComplete="new-password"
                  />
                </FormField>
                <FormField
                  label={t.rich("agreement", {
                    terms: agreementLink(agreement.termsUrl),
                    privacy: agreementLink(agreement.privacyUrl),
                  })}
                  orientation="horizontal"
                  error={errors.terms}
                  required
                >
                  <Checkbox
                    name="terms"
                    checked={isChecked}
                    onCheckedChange={(checked) => setIsChecked(checked === true)}
                  />
                </FormField>
                {/*
                  `Button`, not a `<button>` copying its primary class string.

                  What stood here was that copy — and it is the one that had to
                  chase, because it wrote its own ink and therefore did not
                  follow `--app-on-primary` when a fork re-branded. It also had
                  no `type`, so it was a submit only by an accident of being
                  inside a `<form>`; no focus ring; and none of the
                  coarse-pointer floor that was measured.
                */}
                <div>
                  <Button
                    type="submit"
                    size="sm"
                    className="w-full"
                    loading={pending}
                    disabled={waitSeconds > 0}
                  >
                    {pending ? t("signing-up") : t("sign-up")}
                  </Button>
                </div>
              </div>
            </form>

            <div className="mt-5">
              <p className="text-foreground-muted text-center text-sm font-normal sm:text-start">
                {t("already-have-an-account")}{" "}
                <Link
                  href="/signin"
                  /* Underlined **at rest**, not on hover. axe measured this
                     link at 1.26:1 against the sentence around it in light and
                     1.11:1 in dark, where the bar for colour alone is 3:1 — so
                     colour was the only thing marking it and it was not marking
                     it. A hover underline reaches neither a reader who is not
                     hovering nor one who cannot see the hue. */
                  className="text-primary-strong hover:text-primary-hover underline underline-offset-2"
                >
                  {t("sign-in")}
                </Link>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
