"use client";
import { ChevronLeft, KeyRound } from "lucide-react";
import { useTranslations } from "next-intl";
import * as React from "react";

import { AuthHeading } from "@/components/auth/auth-chrome";
import Button from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { OneTimeCodeInput } from "@/components/ui/one-time-code-input";
import { signInWaitLabel } from "@/lib/api/react/useSignIn";

const CODE_LENGTH = 6;

export interface TwoFactorFormProps {
  /** Why the last code failed, already drawn. */
  failure: React.ReactNode;
  pending: boolean;
  /** Seconds until another attempt may be sent; 0 when it may be sent now. */
  waitSeconds: number;
  /** Resolves once the code was answered; navigating away on success is the caller's. */
  onSubmit: (code: string) => Promise<void>;
  /** Offers a passkey in place of the code. Absent where the browser has none. */
  onPasskey?: () => Promise<void>;
  onBack: () => void;
}

/**
 * The second half of a sign-in: a six-digit code, or a recovery code.
 *
 * Both go to the same place, and the backend tells them apart. They are two
 * controls because they are two things to type: six boxes cannot hold a
 * recovery code, and a free field would lose the phone's code autofill.
 */
export function TwoFactorForm({
  failure,
  pending,
  waitSeconds,
  onSubmit,
  onPasskey,
  onBack,
}: TwoFactorFormProps) {
  const t = useTranslations("auth.signinform");
  const [recovery, setRecovery] = React.useState(false);
  const [code, setCode] = React.useState("");
  const [missing, setMissing] = React.useState(false);

  const change = (value: string) => {
    setCode(value);
    setMissing(false);
  };

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending || waitSeconds > 0) return;
    const typed = code.trim();
    if (recovery ? typed === "" : typed.length < CODE_LENGTH) {
      setMissing(true);
      return;
    }
    await onSubmit(typed);
    // A refused code is never worth correcting: the next one is different. A
    // recovery code is, because it was copied by hand.
    if (!recovery) setCode("");
  };

  const error = missing ? t("code-required") : undefined;

  return (
    <div className="flex w-full flex-1 flex-col">
      <div className="mx-auto mb-5 w-full max-w-md sm:pt-10">
        <Button variant="ghost" size="sm" onClick={onBack}>
          <ChevronLeft className="rtl:rotate-180" />
          {t("back")}
        </Button>
      </div>
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center">
        <AuthHeading
          title={t("two-factor-title")}
          description={t(recovery ? "recovery-description" : "two-factor-description")}
        />
        <form onSubmit={submit} noValidate>
          <div className="space-y-6">
            {failure}
            {/* Focused on arrival: the page changed under the operator, and the
                field is the only thing on it to do. Keyed, so switching between
                the two controls focuses the one that replaced the other. */}
            {recovery ? (
              <FormField key="recovery" label={t("recovery-code")} error={error} required>
                <Input
                  name="recovery-code"
                  dir="ltr"
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  autoFocus
                  value={code}
                  onChange={(event) => change(event.target.value)}
                />
              </FormField>
            ) : (
              <FormField key="code" label={t("code")} error={error} required>
                <OneTimeCodeInput length={CODE_LENGTH} autoFocus value={code} onChange={change} />
              </FormField>
            )}
            <Button
              className="w-full"
              size="sm"
              type="submit"
              loading={pending}
              disabled={waitSeconds > 0}
            >
              {pending
                ? t("signing-in")
                : (signInWaitLabel(waitSeconds, t) ?? t("verify-and-sign-in"))}
            </Button>
            {onPasskey && (
              <Button
                className="w-full"
                variant="outline"
                size="sm"
                disabled={pending || waitSeconds > 0}
                onClick={() => void onPasskey()}
              >
                <KeyRound aria-hidden="true" />
                {t("use-passkey")}
              </Button>
            )}
            <Button
              className="w-full"
              variant="ghost"
              size="sm"
              onClick={() => {
                setRecovery(!recovery);
                change("");
              }}
            >
              {t(recovery ? "use-app-code" : "use-recovery-code")}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
