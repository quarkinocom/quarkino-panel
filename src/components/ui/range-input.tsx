"use client";

import { useTranslations } from "next-intl";
import * as React from "react";

import { FormFieldBoundary, useFormField, useFormFieldLabelId } from "@/components/ui/form-field";
import { NumberInput } from "@/components/ui/number-input";
import { cn } from "@/lib/cn";
import { isRangeReversed, type NumberRange } from "@/lib/forms/range";

export type { NumberRange };

export interface RangeInputProps {
  value: NumberRange;
  onChange: (value: NumberRange) => void;
  /** The start's label. Defaults to the panel's own word. */
  fromLabel?: string;
  /** The end's label. Defaults to the panel's own word. */
  toLabel?: string;
  /** What the numbers count, drawn inside each box at its end. */
  unit?: string;
  min?: number;
  max?: number;
  step?: number;
  disabled?: boolean;
  readOnly?: boolean;
  invalid?: boolean;
  className?: string;
}

/**
 * A from/to pair of numbers: two boxes, not a slider.
 *
 * Both ends may stay empty, and `null` is "no limit" rather than zero. A start
 * past the end marks both boxes and says so under them in words; the
 * decision whether to block the save is the form's, through
 * `isRangeReversed`.
 *
 * It is one field. The wrapping group takes `FormField`'s wiring, so the
 * field's label names the pair and its description and error are read with it,
 * and each box is named by its own end. The boxes are `NumberInput`s without
 * step buttons, so Persian digits, grouping and the unit behave as they do
 * everywhere else. Two dates are `DatePicker` in `range` mode instead.
 */
export function RangeInput({
  value,
  onChange,
  fromLabel,
  toLabel,
  unit,
  min,
  max,
  step,
  disabled,
  readOnly = false,
  invalid = false,
  className,
}: RangeInputProps) {
  const t = useTranslations("range-input");
  const field = useFormField({ role: "group" });
  // Said on the inputs and not on the group: `aria-invalid` means nothing on a
  // `group`, and a red message over untouched-looking inputs points nowhere.
  const failed = invalid || field["aria-invalid"] === true;
  const labelId = useFormFieldLabelId();
  const base = React.useId();
  const isDisabled = disabled ?? Boolean(field.disabled);
  const reversed = isRangeReversed(value);
  const noteId = `${base}-order`;
  const marked = failed || reversed;

  const end = (which: "from" | "to", label: string) => {
    const id = `${base}-${which}`;
    return (
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <label htmlFor={id} className="text-theme-xs text-foreground-muted font-medium">
          {label}
        </label>
        <NumberInput
          id={id}
          controls={false}
          value={value[which]}
          onChange={(next) => onChange({ ...value, [which]: next })}
          min={min}
          max={max}
          step={step}
          unit={unit}
          disabled={isDisabled || undefined}
          readOnly={readOnly}
          invalid={marked}
          aria-invalid={marked || undefined}
          aria-describedby={reversed ? noteId : undefined}
        />
      </div>
    );
  };

  return (
    <div
      id={field.id}
      role="group"
      aria-labelledby={labelId}
      aria-describedby={field["aria-describedby"]}
      className={cn("flex w-full min-w-0 flex-col gap-1.5", className)}
    >
      <FormFieldBoundary>
        <div className="flex flex-col gap-3 sm:flex-row">
          {end("from", fromLabel ?? t("from"))}
          {end("to", toLabel ?? t("to"))}
        </div>
        {reversed && (
          <p id={noteId} className="text-theme-xs text-danger-strong">
            {t("order")}
          </p>
        )}
      </FormFieldBoundary>
    </div>
  );
}
