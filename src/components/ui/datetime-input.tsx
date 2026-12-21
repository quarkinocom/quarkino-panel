"use client";

import { useLocale, useTranslations } from "next-intl";
import * as React from "react";

import { DatePicker } from "@/components/ui/date-picker";
import { FormFieldBoundary, useFormField, useFormFieldLabelId } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { TimePicker } from "@/components/ui/time-picker";
import { cn } from "@/lib/cn";
import { formatDay, formatTime } from "@/lib/format";

import { joinDateTime, splitDateTime, type DateTimeParts } from "./datetime-input-value";

export interface DateTimeInputProps {
  /** `YYYY-MM-DDTHH:mm`, a wall-clock reading with no zone, or `null`. */
  value: string | null;
  /** Called with the pair once both halves are chosen, and with `null` while either is missing. */
  onChange: (value: string | null) => void;
  /** Earliest and latest day, as ISO days. */
  min?: string;
  max?: string;
  minuteStep?: number;
  disabled?: boolean;
  readOnly?: boolean;
  invalid?: boolean;
  className?: string;
}

/**
 * A day and a time of day, chosen together.
 *
 * `DatePicker` and `TimePicker` already exist and already know the calendar
 * and the clock of the locale; this is the pairing and nothing else. The value
 * is one string, `YYYY-MM-DDTHH:mm`, **wall-clock with no zone**: see
 * `datetime-input-value.ts`.
 *
 * Half a datetime is not a datetime. While only one half is chosen the
 * control keeps what was chosen on screen and reports `null`, so a required
 * field stays unsatisfied instead of saving a guess at the other half. It is
 * one field: the wrapping group is named by the label, the two triggers by
 * *Date* and *Time*, and the boundary stops either from claiming the field's
 * id. Read-only draws the reading into a read-only `Input`, since a picker
 * trigger is a `button` and cannot carry `aria-readonly`.
 */
export function DateTimeInput({
  value,
  onChange,
  min,
  max,
  minuteStep,
  disabled,
  readOnly = false,
  invalid = false,
  className,
}: DateTimeInputProps) {
  const t = useTranslations("datetime-input");
  const locale = useLocale();
  const field = useFormField({ role: "group" });
  // Said on the inputs and not on the group: `aria-invalid` means nothing on a
  // `group`, and a red message over untouched-looking inputs points nowhere.
  const failed = invalid || field["aria-invalid"] === true;
  const labelId = useFormFieldLabelId();
  const isDisabled = disabled ?? Boolean(field.disabled);

  // The half-chosen state. Cleared whenever the stored value arrives as a
  // whole one, so a form reset or a load replaces what was being typed.
  const [draft, setDraft] = React.useState<DateTimeParts | null>(null);
  const [seen, setSeen] = React.useState(value);
  if (seen !== value) {
    setSeen(value);
    if (value) setDraft(null);
  }
  const parts = draft ?? splitDateTime(value);

  const choose = (next: DateTimeParts) => {
    const joined = joinDateTime(next);
    const nothing = !next.day && !next.time;
    setDraft(joined || nothing ? null : next);
    onChange(joined);
  };

  if (readOnly) {
    const whole = joinDateTime(parts);
    const reading =
      parts.day && whole
        ? `${formatDay(parts.day, { locale })} ${formatTime(new Date(`${whole}:00Z`), { locale, timeZone: "UTC" })}`
        : "";
    return <Input readOnly value={reading} className={className} />;
  }

  return (
    <div
      id={field.id}
      role="group"
      aria-labelledby={labelId}
      aria-describedby={field["aria-describedby"]}
      className={cn("flex w-full min-w-0 flex-col gap-3 sm:flex-row", className)}
    >
      <FormFieldBoundary>
        <div className="min-w-0 flex-1">
          <DatePicker
            aria-label={t("date")}
            value={parts.day}
            onValueChange={(day) => choose({ ...parts, day })}
            min={min}
            max={max}
            disabled={isDisabled}
            invalid={failed}
          />
        </div>
        <div className="min-w-0 flex-1">
          <TimePicker
            aria-label={t("time")}
            value={parts.time}
            onValueChange={(time) => choose({ ...parts, time })}
            minuteStep={minuteStep}
            disabled={isDisabled}
            invalid={failed}
          />
        </div>
      </FormFieldBoundary>
    </div>
  );
}
