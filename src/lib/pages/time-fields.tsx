"use client";

import { useLocale } from "next-intl";

import { asText } from "@/components/fields/options";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { TimePicker } from "@/components/ui/time-picker";
import { clockIn, formatDateTime, isoDayIn } from "@/lib/format";
import type { FieldControlProps } from "@/lib/forms/registry";

import { instantOf } from "@/lib/instant";

/**
 * A page form's time and date-and-time controls. The time picker is drawn by
 * few forms, so `fields.tsx` fetches this module when one of them draws it.
 */

/** `HH:mm` on the panel's clock, which is what a time picker holds. */
function clockText(at: Date): string {
  const { hour, minute } = clockIn(at);
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

/** A time of day, `HH:mm` on a 24-hour clock, read in the reader's own clock. */
export function TimeField({ field, value, onChange, disabled }: FieldControlProps<string | null>) {
  return (
    <TimePicker
      value={typeof value === "string" && value ? value : null}
      onValueChange={onChange}
      disabled={disabled}
      readOnly={field.readOnly}
      placeholder={asText(field.config?.placeholder) || undefined}
    />
  );
}

export function DateTimeField({
  field,
  value,
  onChange,
  disabled,
}: FieldControlProps<string | null>) {
  const locale = useLocale();
  if (field.readOnly) {
    return <Input readOnly value={value ? formatDateTime(value, { locale }) : ""} />;
  }
  const at = value ? new Date(value) : null;
  const day = at ? isoDayIn(at) : null;
  const time = at ? clockText(at) : null;
  const placeholder = asText(field.config?.placeholder) || undefined;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="min-w-0 flex-1">
        <DatePicker
          value={day}
          disabled={disabled}
          placeholder={placeholder}
          onValueChange={(next) => onChange(next ? instantOf(next, time ?? "00:00") : null)}
        />
      </div>
      {day && (
        <TimePicker
          aria-label={field.label}
          value={time}
          disabled={disabled}
          onValueChange={(next) => onChange(instantOf(day, next ?? "00:00"))}
        />
      )}
    </div>
  );
}
