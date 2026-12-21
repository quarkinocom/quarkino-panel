"use client";

import { DateTimeInput } from "@/components/ui/datetime-input";
import type { FieldControlProps } from "@/lib/forms/registry";

import { configNumber, configText } from "./options";

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * A day and a time. The value is `YYYY-MM-DDTHH:mm`, wall-clock with no zone;
 * bounds are `config.min` and `config.max` as ISO days, the minute grid
 * `config.minuteStep`.
 */
export function DateTimeField({
  field,
  value,
  onChange,
  disabled,
}: FieldControlProps<string | null>) {
  const day = (key: string) => {
    const raw = configText(field, key);
    return raw && ISO_DAY.test(raw) ? raw : undefined;
  };
  return (
    <DateTimeInput
      value={value ?? null}
      onChange={onChange}
      min={day("min")}
      max={day("max")}
      minuteStep={configNumber(field, "minuteStep")}
      disabled={disabled}
      readOnly={field.readOnly}
    />
  );
}
