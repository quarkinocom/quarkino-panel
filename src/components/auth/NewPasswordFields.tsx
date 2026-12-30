"use client";
import { useTranslations } from "next-intl";

import { FormField } from "@/components/ui/form-field";
import { PasswordInput } from "@/components/ui/password-input";
import type { AppError } from "@/lib/api/app-error";

export interface NewPassword {
  next: string;
  repeat: string;
}

/** What is wrong with a new password before it is sent, as message keys. */
export function newPasswordProblems({
  next,
  repeat,
}: NewPassword): Partial<Record<keyof NewPassword, "new-password-required" | "passwords-differ">> {
  if (!next) return { next: "new-password-required" };
  return next === repeat ? {} : { repeat: "passwords-differ" };
}

/**
 * What the backend says about the new password. Its policy always names the
 * field `password`, and its request schema names it as it was sent.
 */
export const newPasswordRefusal = (error: AppError | null): string | undefined =>
  error?.fields?.newPassword ?? error?.fields?.password;

/**
 * A new password, typed twice.
 *
 * There is no strength readout: what a password must have is a setting of the
 * backend, and it says what is missing in its own words. Its length is the one
 * thing said beforehand, where the backend told it.
 */
export function NewPasswordFields({
  value,
  onChange,
  errors,
  minLength,
}: {
  value: NewPassword;
  onChange: (value: NewPassword) => void;
  errors: Partial<Record<keyof NewPassword, string>>;
  minLength?: number;
}) {
  const t = useTranslations("auth.password");
  return (
    <>
      <FormField
        label={t("new-password")}
        description={minLength && t("at-least", { count: minLength })}
        error={errors.next}
        required
      >
        <PasswordInput
          name="new-password"
          autoComplete="new-password"
          value={value.next}
          onChange={(event) => onChange({ ...value, next: event.target.value })}
        />
      </FormField>
      <FormField label={t("repeat-password")} error={errors.repeat} required>
        <PasswordInput
          name="repeat-password"
          autoComplete="new-password"
          value={value.repeat}
          onChange={(event) => onChange({ ...value, repeat: event.target.value })}
        />
      </FormField>
    </>
  );
}
