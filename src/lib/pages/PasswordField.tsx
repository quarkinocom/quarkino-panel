"use client";
import * as React from "react";

import { asText, textConfigOf } from "@/components/fields/options";
import { PasswordInput } from "@/components/ui/password-input";
import type { FieldControlProps } from "@/lib/forms/registry";

export function PasswordField({
  field,
  value,
  onChange,
  onBlur,
  disabled,
}: FieldControlProps<string>) {
  return (
    <PasswordInput
      value={asText(value)}
      disabled={disabled}
      onChange={(event) => onChange(event.target.value)}
      onBlur={onBlur}
      {...textConfigOf(field, "current-password")}
    />
  );
}
