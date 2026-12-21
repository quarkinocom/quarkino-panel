"use client";

import { TranslationsInput, type TranslationLocale } from "@/components/ui/translations-input";
import { localeDirection, localeNames, locales } from "@/i18n/config";
import type { FieldControlProps } from "@/lib/forms/registry";
import type { FieldMetadata } from "@/lib/forms/types";
import { toTranslations, type TranslationValues } from "@/lib/forms/translations";

/**
 * The languages a value is written in: `config.locales` as
 * `[{ code, label, dir? }]` when the server names them, and the panel's own
 * otherwise. The panel's names are each language's own word for itself, so
 * they are not translated.
 */
export function translationLocalesOf(field: FieldMetadata): TranslationLocale[] {
  const raw = field.config?.locales;
  if (Array.isArray(raw)) {
    const named = raw.flatMap((entry): TranslationLocale[] => {
      if (!entry || typeof entry !== "object") return [];
      const record = entry as Record<string, unknown>;
      if (typeof record.code !== "string") return [];
      return [
        {
          code: record.code,
          label: typeof record.label === "string" ? record.label : record.code,
          dir: record.dir === "ltr" || record.dir === "rtl" ? record.dir : undefined,
        },
      ];
    });
    if (named.length > 0) return named;
  }
  return locales.map((code) => ({
    code,
    label: localeNames[code],
    dir: localeDirection[code],
  }));
}

/** One box per language. `config.multiline` makes each a paragraph. */
export function TranslationsField({
  field,
  value,
  onChange,
  disabled,
}: FieldControlProps<TranslationValues>) {
  return (
    <TranslationsInput
      value={toTranslations(value)}
      onChange={onChange}
      locales={translationLocalesOf(field)}
      multiline={field.config?.multiline === true}
      flagMissing
      disabled={disabled}
      readOnly={field.readOnly}
      maxLength={typeof field.config?.maxLength === "number" ? field.config.maxLength : undefined}
    />
  );
}
