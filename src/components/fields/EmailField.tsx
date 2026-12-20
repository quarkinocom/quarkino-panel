"use client";

import { Input } from "@/components/ui/input";
import type { FieldControlProps } from "@/lib/forms/registry";

import { asText, textConfigOf } from "./options";

export function EmailField({
  field,
  value,
  onChange,
  onBlur,
  disabled,
}: FieldControlProps<string>) {
  return (
    <Input
      type="email"
      inputMode="email"
      // An address is a Latin identifier however Persian the form around it is.
      dir="ltr"
      value={asText(value)}
      disabled={disabled}
      readOnly={field.readOnly}
      onChange={(event) => onChange(event.target.value)}
      onBlur={onBlur}
      // `email` is a token the panel may safely name — unlike TEXT, where the
      // guess is what does the damage. The server still overrides it, because
      // only the server knows this is the billing address.
      {...textConfigOf(field, "email")}
    />
  );
}
