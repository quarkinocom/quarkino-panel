"use client";

import { useLocale } from "next-intl";

import { DatePicker, type DateValue } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { formatDay } from "@/lib/format";
import type { FieldControlProps } from "@/lib/forms/registry";

/**
 * A day, in whatever calendar the locale implies.
 *
 * The round-trip AC 4 asks for is a property of `DatePicker` rather than
 * something this binding adds: it draws a Jalali grid for `fa` and a Gregorian
 * one for `en`, and the value is an **ISO day in both**. A Persian operator
 * picks 1 Farvardin and the form holds `2026-03-21`.
 *
 * That is the rule `src/lib/calendar.ts` exists for — the calendar is a
 * presentation, and storing the presentation is how a date comes back a day
 * out. `scripts/check-calendar.mjs` round-trips 2,922 Jalali days on every
 * lint, so this binding inherits a guarantee rather than making one.
 *
 * `readOnly` renders the day rather than the picker, for the reason
 * `FormField` already had to work out for `aria-required`: the trigger is a
 * `button`, and `aria-readonly` on a button is not a nuance — it is invalid,
 * and a screen reader is entitled to drop it. So the second shape is not
 * reachable here and the third is, and it is rendered into a read-only input
 * so the day keeps a tab stop and stays copyable. The formatting is the same
 * `formatDate` the trigger uses, so the read-only day and the editable one are
 * the same words in the same calendar.
 *
 * **Bounds come from `config.min` and `config.max`**, as ISO days, on the
 * convention `NumberField` reads its own by: the field-metadata surface
 * declares only `required`, and `config` is left open. Read defensively — a
 * bound that is not a `YYYY-MM-DD` is no bound rather than a form that throws.
 * `isDisabled` has no route through metadata, because a function is not JSON;
 * a fork whose server marks holidays registers its own `DATE` entry around
 * `DatePicker` and hands it one.
 */
export function DateField({ value, onChange, disabled, field }: FieldControlProps<DateValue>) {
  const locale = useLocale();
  const iso = (value ?? null) as DateValue;
  const config = field.config ?? {};
  const day = (key: string) => {
    const raw = config[key];
    return typeof raw === "string" && ISO_DAY.test(raw) ? raw : undefined;
  };

  if (field.readOnly) {
    // `formatDay`, not `formatDate`: a stored day has no zone, and read in the
    // configured one it would show a day early west of Greenwich — the whole
    // class of bug `src/lib/calendar.ts` exists to keep out of this repo.
    return <Input readOnly value={iso ? formatDay(iso, { locale }) : ""} />;
  }

  return (
    <DatePicker
      value={iso}
      disabled={disabled}
      min={day("min")}
      max={day("max")}
      onValueChange={(next) => onChange(next)}
    />
  );
}

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
