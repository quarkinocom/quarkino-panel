"use client";

import { useTranslations } from "next-intl";
import * as React from "react";

import { FormFieldBoundary, useFormField, useFormFieldLabelId } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/cn";
import { missingTranslations, type TranslationValues } from "@/lib/forms/translations";

/** A code a browser can name as a language. Any other is not put on `lang`, where it would be wrong. */
function isLanguage(code: string): boolean {
  try {
    return (
      new Intl.DisplayNames(["en"], { type: "language", fallback: "none" }).of(code) !== undefined
    );
  } catch {
    return false;
  }
}

/** One language the value is written in. Both words are the caller's. */
export interface TranslationLocale {
  /** The key the text is stored under: `fa`, `en`. */
  code: string;
  /** What the language is called, in its own words. */
  label: string;
  /** The direction the language is written in. Left to the text when absent. */
  dir?: "ltr" | "rtl";
}

export interface TranslationsInputProps {
  /** Text by locale code. Codes not in `locales` are kept untouched. */
  value: TranslationValues;
  onChange: (value: TranslationValues) => void;
  locales: readonly TranslationLocale[];
  /** A paragraph per language rather than a line. */
  multiline?: boolean;
  /** Mark the languages with nothing in them. */
  flagMissing?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  invalid?: boolean;
  maxLength?: number;
  className?: string;
}

/**
 * One value, written once per language.
 *
 * A single input with a language switcher hides every language but one, and an
 * operator who fixed the Persian title never learns the English one is blank.
 * So each language gets its own box, labelled in its own words and laid out in
 * its own direction, all on screen at once.
 *
 * It is one field: the group is named by the field's label, each box by its
 * language, and `disabled`, `readOnly` and `invalid` cross `FormFieldBoundary`
 * as props. `flagMissing` says «Not written yet» beside a language with
 * nothing in it, in words and not in colour alone, and a value for a code that
 * is not offered is neither shown nor dropped.
 */
export function TranslationsInput({
  value,
  onChange,
  locales,
  multiline = false,
  flagMissing = false,
  disabled,
  readOnly = false,
  invalid = false,
  maxLength,
  className,
}: TranslationsInputProps) {
  const t = useTranslations("translations");
  const base = React.useId();
  const field = useFormField({ role: "group" });
  // Said on the inputs and not on the group: `aria-invalid` means nothing on a
  // `group`, and a red message over untouched-looking inputs points nowhere.
  const failed = invalid || field["aria-invalid"] === true;
  const labelId = useFormFieldLabelId();
  const isDisabled = disabled ?? Boolean(field.disabled);
  const missing = flagMissing
    ? new Set(
        missingTranslations(
          value,
          locales.map((locale) => locale.code),
        ),
      )
    : new Set<string>();

  return (
    <div
      id={field.id}
      role="group"
      aria-labelledby={labelId}
      aria-describedby={field["aria-describedby"]}
      className={cn("flex w-full min-w-0 flex-col gap-3", className)}
    >
      <FormFieldBoundary>
        {locales.map((locale) => {
          const id = `${base}-${locale.code}`;
          const noteId = `${id}-missing`;
          const shared = {
            id,
            dir: locale.dir ?? "auto",
            lang: isLanguage(locale.code) ? locale.code : undefined,
            value: value[locale.code] ?? "",
            disabled: isDisabled || undefined,
            readOnly,
            invalid: failed,
            "aria-invalid": failed || undefined,
            maxLength,
            "aria-describedby": missing.has(locale.code) ? noteId : undefined,
          } as const;
          return (
            <div key={locale.code} className="flex flex-col gap-1.5">
              <div className="flex items-baseline justify-between gap-2">
                <label htmlFor={id} className="text-theme-xs text-foreground-muted font-medium">
                  {locale.label}
                </label>
                {missing.has(locale.code) && (
                  <span id={noteId} className="text-theme-xs text-foreground-subtle">
                    {t("missing")}
                  </span>
                )}
              </div>
              {multiline ? (
                <Textarea
                  {...shared}
                  rows={3}
                  onChange={(event) => onChange({ ...value, [locale.code]: event.target.value })}
                />
              ) : (
                <Input
                  {...shared}
                  onChange={(event) => onChange({ ...value, [locale.code]: event.target.value })}
                />
              )}
            </div>
          );
        })}
      </FormFieldBoundary>
    </div>
  );
}
