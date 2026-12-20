"use client";

import { Input } from "@/components/ui/input";
import type { FieldControlProps } from "@/lib/forms/registry";

import { asText, textConfigOf } from "./options";

/**
 * A single line of text.
 *
 * `autocomplete` comes from the metadata rather than being guessed. A password
 * manager offers to fill a field it recognises, and one that guesses wrong
 * offers to fill a slug with somebody's street address — so the default is
 * `off` and a server that knows says so.
 */
export function TextField({ field, value, onChange, onBlur, disabled }: FieldControlProps<string>) {
  // `off` by default: a password manager that guesses wrong offers to fill a
  // slug with somebody's street address. A server that knows says so.
  return (
    <Input
      type="text"
      value={asText(value)}
      disabled={disabled}
      readOnly={field.readOnly}
      onChange={(event) => onChange(event.target.value)}
      onBlur={onBlur}
      {...textConfigOf(field, "off")}
    />
  );
}
