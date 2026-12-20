"use client";

import { useTranslations } from "next-intl";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { PasswordInput } from "@/components/ui/password-input";
import { cn } from "@/lib/cn";

export interface SecretFieldProps {
  /** Whether the server holds a value. It never sends it; it says one exists. */
  stored: boolean;
  /**
   * The replacement typed so far, or `undefined` for *keep what is stored*.
   * Never `""` for keeping: an empty string sent to the server erases it.
   */
  value: string | undefined;
  onChange: (value: string | undefined) => void;
  name?: string;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
}

/**
 * A secret the server keeps and never sends back: a password on a stored
 * channel, a provider's key.
 *
 * Measured across the two specs, this is the common shape. Three operations say
 * so outright (Quarkino's `PATCH /admin/notifications/channels/{id}`: *"omit
 * `config.pass` to keep the stored password"*), and seventeen more answer with
 * the value masked and no way to reveal it — which on screen is the same
 * object: there is a value here, it is not shown, and typing replaces it.
 *
 * **Leaving it untouched sends nothing.** The value is `undefined` until
 * something is typed, and clearing what was typed returns it to `undefined`,
 * never to `""` — because an empty string is a value, and on these endpoints it
 * is the value that erases the password. `withSecret` builds the payload so the
 * key is absent rather than empty.
 *
 * The field is always empty on arrival: what is stored is never in the DOM, so
 * there is nothing here to reveal. The eye beside it shows what the operator
 * is typing, which is theirs.
 */
export function SecretField({
  stored,
  value,
  onChange,
  name,
  placeholder,
  disabled,
  className,
}: SecretFieldProps) {
  const t = useTranslations("ui.secret");
  const statusId = React.useId();
  const replacing = value !== undefined;

  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <PasswordInput
        name={name}
        value={value ?? ""}
        // An empty box is "keep", not "set to nothing".
        onChange={(event) => onChange(event.target.value === "" ? undefined : event.target.value)}
        // Neither a sign-in nor a new account's password: nothing a password
        // manager should fill here or offer to save.
        autoComplete="off"
        placeholder={placeholder ?? (stored ? t("placeholder-keep") : undefined)}
        disabled={disabled}
        aria-describedby={statusId}
      />
      <p id={statusId} className="text-theme-xs text-foreground-muted flex items-center gap-2">
        <span>{stored ? (replacing ? t("replacing") : t("stored")) : t("not-set")}</span>
        {stored && replacing && !disabled && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="text-theme-xs h-auto px-1 py-0 underline underline-offset-2"
            onClick={() => onChange(undefined)}
          >
            {t("keep")}
          </Button>
        )}
      </p>
    </div>
  );
}

/**
 * `payload` with `key` set only where there is a replacement to send.
 *
 * The one place the rule lives: absent means keep, and absent is not `""`.
 */
export function withSecret<T extends Record<string, unknown>>(
  payload: T,
  key: string,
  value: string | undefined,
): T {
  if (value === undefined) {
    const { [key]: _dropped, ...rest } = payload;
    void _dropped;
    return rest as T;
  }
  return { ...payload, [key]: value };
}
