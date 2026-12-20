"use client";

import { NumberInput } from "@/components/ui/number-input";
import type { FieldControlProps } from "@/lib/forms/registry";

/**
 * A number, shown in the reader's digits and stored as a number.
 *
 * The control is `NumberInput`, and this is the adapter that hands it a
 * `SchemaForm` field — the shape `PhoneField` already has. The locale
 * formatting, the parse and the editing buffer used to live here, which meant
 * the only way to hold them was to mount a `SchemaForm`, which is what that gap cost, and this is the same fold one field type over.
 *
 * **`controls` is off unless the metadata asks for it.** Two buttons are worth
 * their space for a quantity picked out of a set of three and are noise beside
 * an amount typed in full, and the server is the only thing that knows which
 * of the two a field is.
 */
export function NumberField({
  field,
  value,
  onChange,
  onBlur,
  disabled,
}: FieldControlProps<number | null>) {
  const config = field.config ?? {};
  const number = (key: string) => {
    const raw = config[key];
    return typeof raw === "number" ? raw : undefined;
  };

  return (
    <NumberInput
      value={value ?? null}
      onChange={onChange}
      onBlur={onBlur}
      disabled={disabled}
      readOnly={field.readOnly}
      min={number("min")}
      max={number("max")}
      step={number("step") ?? 1}
      controls={config.controls === true}
    />
  );
}
