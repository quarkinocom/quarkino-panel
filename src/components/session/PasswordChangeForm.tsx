"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import {
  NewPasswordFields,
  newPasswordProblems,
  newPasswordRefusal,
  type NewPassword,
} from "@/components/auth/NewPasswordFields";
import { AuthFailure, AuthHeading } from "@/components/auth/auth-chrome";
import { MainContent } from "@/components/common/MainContent";
import Button from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { PasswordInput } from "@/components/ui/password-input";
import { TRANSPORT_ERROR, isAppError, type AppError } from "@/lib/api/app-error";
import { signInFailureMessage } from "@/lib/api/react/useSignIn";

const subscribeNever = () => () => {};
const yes = () => true;
const no = () => false;

export interface PasswordChangeFormProps {
  /** Sends the change. Rejects with an `AppError`. */
  onChangePassword: (change: { currentPassword: string; newPassword: string }) => Promise<void>;
  /** The password was replaced and the panel is open. */
  onDone: () => void;
  onSignOut: () => void;
}

/**
 * Replacing the first password, where nothing else is allowed until it is done.
 *
 * It stands in for the whole shell, so it has the page's `<main>` and heading,
 * and the one other thing an operator may want here: to leave.
 */
export default function PasswordChangeForm({
  onChangePassword,
  onDone,
  onSignOut,
}: PasswordChangeFormProps) {
  const t = useTranslations("auth.password");
  const tSignIn = useTranslations("auth.signinform");
  const [current, setCurrent] = React.useState("");
  const [password, setPassword] = React.useState<NewPassword>({ next: "", repeat: "" });
  const [local, setLocal] = React.useState<{ current?: string; next?: string; repeat?: string }>(
    {},
  );
  const [error, setError] = React.useState<AppError | null>(null);
  const [pending, setPending] = React.useState(false);

  // The form arrives in the server's HTML, and the operator gets here by a full
  // load, so on a slow phone it is on screen well before it is alive. What was
  // typed into it then is thrown away when React takes the fields over, and a
  // press of Save before that is the browser's own submit, which puts the
  // passwords in the address. So nothing in it can be typed in or pressed until
  // it works, and the first field takes the focus once it can.
  const hydrated = React.useSyncExternalStore(subscribeNever, yes, no);
  const currentField = React.useRef<HTMLInputElement>(null);
  React.useEffect(() => {
    if (hydrated) currentField.current?.focus();
  }, [hydrated]);

  const wrongCurrent = error?.key === "auth.current_password_incorrect";
  const refusedNew = newPasswordRefusal(error);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending) return;
    const problems = newPasswordProblems(password);
    const found = {
      ...(current ? {} : { current: tSignIn("password-required") }),
      ...(problems.next ? { next: t(problems.next) } : {}),
      ...(problems.repeat ? { repeat: t(problems.repeat) } : {}),
    };
    setLocal(found);
    setError(null);
    if (Object.keys(found).length > 0) return;

    setPending(true);
    try {
      await onChangePassword({ currentPassword: current, newPassword: password.next });
      // Still pending: the page is about to be replaced.
      onDone();
    } catch (cause) {
      setPending(false);
      setError(
        isAppError(cause) ? cause : { code: TRANSPORT_ERROR.UNKNOWN, message: "", status: 0 },
      );
    }
  };

  return (
    <MainContent className="bg-surface flex min-h-screen flex-col justify-center p-6">
      <div className="mx-auto w-full max-w-md">
        <AuthHeading title={t("must-title")} description={t("must-description")} />
        <form onSubmit={submit} noValidate>
          <fieldset disabled={!hydrated} className="min-w-0 space-y-6">
            {/* A refusal that belongs to a field is said on the field alone. */}
            {error && !wrongCurrent && !refusedNew && (
              <AuthFailure
                message={signInFailureMessage(error, error.retryAfterSeconds ?? 0, tSignIn)}
                requestId={error.requestId}
              />
            )}
            <FormField
              label={t("current-password")}
              error={wrongCurrent ? t("current-password-wrong") : local.current}
              required
            >
              <PasswordInput
                name="current-password"
                autoComplete="current-password"
                ref={currentField}
                value={current}
                onChange={(event) => setCurrent(event.target.value)}
              />
            </FormField>
            <NewPasswordFields
              value={password}
              onChange={setPassword}
              errors={{ next: refusedNew ?? local.next, repeat: local.repeat }}
            />
            <Button className="w-full" size="sm" type="submit" loading={pending}>
              {t("save")}
            </Button>
            <Button className="w-full" variant="ghost" size="sm" onClick={onSignOut}>
              {t("sign-out")}
            </Button>
          </fieldset>
        </form>
      </div>
    </MainContent>
  );
}
