"use client";

import { RangeInput } from "@/components/ui/range-input";
import type { FieldControlProps } from "@/lib/forms/registry";
import type { NumberRange } from "@/lib/forms/range";

import { configNumber, configText } from "./options";

/** A from/to pair. Bounds, step and unit are `config.min`, `max`, `step` and `unit`. */
export function RangeField({ field, value, onChange, disabled }: FieldControlProps<NumberRange>) {
  return (
    <RangeInput
      value={value ?? { from: null, to: null }}
      onChange={onChange}
      min={configNumber(field, "min")}
      max={configNumber(field, "max")}
      step={configNumber(field, "step")}
      unit={configText(field, "unit")}
      fromLabel={configText(field, "fromLabel")}
      toLabel={configText(field, "toLabel")}
      disabled={disabled}
      readOnly={field.readOnly}
    />
  );
}
