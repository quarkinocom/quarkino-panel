"use client";

import { SlugInput } from "@/components/ui/slug-input";
import type { FieldControlProps } from "@/lib/forms/registry";

import { asText, configText } from "./options";

/**
 * An address segment. The fixed prefix is `config.prefix`; a server that sends
 * none gets a bare slug box, never a guessed path.
 */
export function SlugField({ field, value, onChange, onBlur, disabled }: FieldControlProps<string>) {
  return (
    <SlugInput
      prefix={configText(field, "prefix") ?? ""}
      value={asText(value)}
      onChange={onChange}
      onBlur={onBlur}
      disabled={disabled}
      readOnly={field.readOnly}
      maxLength={typeof field.config?.maxLength === "number" ? field.config.maxLength : undefined}
    />
  );
}
