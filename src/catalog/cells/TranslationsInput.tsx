import * as React from "react";

import type { CatalogState } from "@/catalog/types";
import { FormField } from "@/components/ui/form-field";
import { TranslationsInput, type TranslationLocale } from "@/components/ui/translations-input";
import { localeDirection, localeNames, locales } from "@/i18n/config";
import { asField, is, type CatalogRenderer } from "../cell-kit";

/** Each language's own name, in its own direction: the panel's own, not a translation. */
const LOCALES: TranslationLocale[] = locales.map((code) => ({
  code,
  label: localeNames[code],
  dir: localeDirection[code],
}));

/** A title in each language: data a person wrote, so it stays out of the message files. */
const FILLED = { en: "Spring sale", fa: "حراج بهار" };
const ONE_OF_TWO = { en: "Spring sale" };
const OVERFLOWING = {
  en: "A title far longer than the box it sits in, written to see what the field does with it",
  fa: "عنوانی بسیار بلندتر از جعبه‌ای که در آن نشسته است، برای دیدن رفتار فیلد با آن",
};

function TranslationsInputCell({ state, t }: { state: CatalogState; t: (key: string) => string }) {
  const [value, setValue] = React.useState<Record<string, string>>(
    is(state, "invalid")
      ? ONE_OF_TWO
      : is(state, "filled", "required", "read-only", "disabled")
        ? FILLED
        : is(state, "overflow")
          ? OVERFLOWING
          : {},
  );

  return (
    <FormField label={t("translations-label")} {...asField(state, t)}>
      <TranslationsInput
        value={value}
        onChange={setValue}
        locales={LOCALES}
        flagMissing
        disabled={is(state, "disabled")}
        readOnly={is(state, "read-only")}
        invalid={is(state, "invalid")}
      />
    </FormField>
  );
}

export const translationsInputCell: CatalogRenderer = ({ state, t }) => (
  <TranslationsInputCell state={state} t={t} />
);
