"use client";

import { PhoneInput } from "@/components/ui/phone-input";
import type { FieldControlProps } from "@/lib/forms/registry";

import { diallingCodesOf } from "./options";

/**
 * The `PHONE` type's control: `PhoneInput`, handed what the metadata says.
 *
 * A thin adapter on purpose. The control itself — the two-control
 * layout, the canonical `+<code><national>` shape, the Persian digit
 * conversion — lives in `src/components/ui/phone-input.tsx` where a
 * hand-written form can import it; this file owns only the reading of
 * `FieldMetadata`: the offered codes come from `config.options`, read-only
 * comes from the server's claim, and the code half is named by the field's
 * label. Before the split this was the only phone control and only
 * `SchemaForm` could reach it, which is how the repo grew a second, defective
 * one.
 *
 * An absent or empty `config.options` hands the decision to the control's own
 * fallback list rather than making it here — one list, one owner. An option
 * may carry a `pattern` and a `grouping`, which is how a fork's server
 * says what a number under that code looks like.
 */
export function PhoneField({
  field,
  value,
  onChange,
  onBlur,
  disabled,
}: FieldControlProps<string>) {
  const configured = diallingCodesOf(field);

  return (
    <PhoneInput
      value={typeof value === "string" ? value : ""}
      onChange={onChange}
      onBlur={onBlur}
      codes={configured.length ? configured : undefined}
      disabled={disabled}
      readOnly={field.readOnly}
      label={field.label}
    />
  );
}
