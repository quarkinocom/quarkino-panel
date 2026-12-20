"use client";

import { Input } from "@/components/ui/input";
import type { FieldControlProps } from "@/lib/forms/registry";

import { asText, textConfigOf } from "./options";

export function UrlField({ field, value, onChange, onBlur, disabled }: FieldControlProps<string>) {
  return (
    <Input
      type="url"
      inputMode="url"
      dir="ltr"
      value={asText(value)}
      disabled={disabled}
      readOnly={field.readOnly}
      onChange={(event) => onChange(event.target.value)}
      onBlur={onBlur}
      {...textConfigOf(field, "url")}
    />
  );
}
