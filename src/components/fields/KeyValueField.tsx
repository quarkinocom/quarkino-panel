"use client";

import { KeyValueInput } from "@/components/ui/key-value-input";
import type { FieldControlProps } from "@/lib/forms/registry";
import type { KeyValuePair } from "@/lib/forms/key-value";

import { configNumber, configText } from "./options";

/**
 * Pairs of text. The two headings are `config.keyLabel` and `config.valueLabel`
 * (server text), the row bounds `config.min` and `config.max`.
 */
export function KeyValueField({
  field,
  value,
  onChange,
  disabled,
}: FieldControlProps<KeyValuePair[]>) {
  return (
    <KeyValueInput
      value={Array.isArray(value) ? value : []}
      onChange={onChange}
      keyHeader={configText(field, "keyLabel")}
      valueHeader={configText(field, "valueLabel")}
      min={configNumber(field, "min")}
      max={configNumber(field, "max")}
      disabled={disabled}
      readOnly={field.readOnly}
    />
  );
}
