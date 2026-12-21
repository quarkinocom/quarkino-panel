"use client";

import { ColorInput } from "@/components/ui/color-input";
import type { FieldControlProps } from "@/lib/forms/registry";

import { asText } from "./options";

/** A colour: `ColorInput`, with what the metadata says about whether it is editable. */
export function ColorField({
  field,
  value,
  onChange,
  onBlur,
  disabled,
}: FieldControlProps<string>) {
  return (
    <ColorInput
      value={asText(value)}
      onChange={onChange}
      onBlur={onBlur}
      disabled={disabled}
      readOnly={field.readOnly}
    />
  );
}
