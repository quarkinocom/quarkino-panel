"use client";

import { Checkbox } from "@/components/ui/checkbox";
import type { FieldControlProps } from "@/lib/forms/registry";

/**
 * One box, ticked or not. The label and its association come from `FormField`.
 *
 * `readOnly` is `schema-forms`' second shape, for the reason `BooleanField`
 * spells out: the box stays focusable and announced, and the change is refused
 * in the handler because `aria-readonly` does not refuse anything.
 */
export function CheckboxField({
  field,
  value,
  onChange,
  onBlur,
  disabled,
}: FieldControlProps<boolean>) {
  const readOnly = field.readOnly === true;
  return (
    <Checkbox
      checked={Boolean(value)}
      disabled={disabled}
      aria-readonly={readOnly || undefined}
      onCheckedChange={(checked) => {
        if (readOnly) return;
        onChange(checked === true);
      }}
      onBlur={onBlur}
    />
  );
}
