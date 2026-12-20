"use client";

import { Textarea } from "@/components/ui/textarea";
import type { FieldControlProps } from "@/lib/forms/registry";

import { asText, textConfigOf } from "./options";

/**
 * A paragraph from the server's metadata.
 *
 * **It grows by default**, up to `config.maxRows` or ten rows, because
 * this type is chosen when more than a line is expected and a fixed box hides
 * what was written. `config.autoGrow: false` keeps it fixed. **It counts
 * whenever the server states a `maxLength`**: a limit the operator can only
 * find by being cut off is a limit the form has kept to itself.
 */
export function TextareaField({
  field,
  value,
  onChange,
  onBlur,
  disabled,
}: FieldControlProps<string>) {
  const config = field.config ?? {};
  const text = textConfigOf(field, "off");
  return (
    <Textarea
      value={asText(value)}
      disabled={disabled}
      readOnly={field.readOnly}
      // Its own: how tall to start. Four lines rather than the platform's two,
      // because this type is chosen when a sentence is expected.
      rows={typeof config.rows === "number" ? config.rows : 4}
      onChange={(event) => onChange(event.target.value)}
      onBlur={onBlur}
      autoGrow={config.autoGrow !== false}
      maxRows={typeof config.maxRows === "number" ? config.maxRows : undefined}
      showCount={text.maxLength !== undefined}
      {...text}
    />
  );
}
