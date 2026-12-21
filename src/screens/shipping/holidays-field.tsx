"use client";
import * as React from "react";

import { TagsInput } from "@/components/ui/tags-input";
import { formatDay } from "@/lib/format";
import { registerField, type FieldControlProps } from "@/lib/forms/registry";
import { usePage } from "@/lib/pages/PageProvider";

import { isDay, list } from "./shipping";

export const HOLIDAYS = "SHIPPING_HOLIDAYS";

/** The days as the server keeps them, and each in the reader's own calendar beside it. */
function HolidaysField({ value, onChange, disabled }: FieldControlProps<string[]>) {
  const { locale, words } = usePage().reading;
  const days = list(value);
  return (
    <div className="flex flex-col gap-2">
      <TagsInput value={days} onValueChange={onChange} disabled={disabled} />
      {days.length > 0 && (
        <ul className="text-theme-sm text-foreground-muted flex flex-col gap-1">
          {days.map((day) => (
            <li key={day} className="flex flex-wrap gap-x-3">
              <bdi dir="ltr" className="tabular-nums">
                {day}
              </bdi>
              <span className="text-foreground">
                {isDay(day) ? formatDay(day, { locale, weekday: "long" }) : words("not-a-day")}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

registerField<string[]>(
  HOLIDAYS,
  {
    control: HolidaysField,
    empty: () => [],
    parse: list,
    isEmpty: (value) => list(value).length === 0,
  },
  // A reload while developing runs this module again.
  { replace: true },
);
