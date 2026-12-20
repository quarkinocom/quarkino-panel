"use client";

import { Switch } from "@/components/ui/switch";
import type { FieldControlProps } from "@/lib/forms/registry";

/**
 * A setting that is on or off.
 *
 * A switch rather than a checkbox, and the difference is real: a switch is a
 * state that takes effect, a checkbox is an item in a set. `CHECKBOX` is a
 * separate field type for the second — a single box someone ticks to agree to
 * something — and rendering both the same way loses that distinction.
 *
 * `readOnly` takes `schema-forms`' second shape: the switch stays, keeps its
 * tab stop and announces "read only", and the handler refuses to commit.
 * `aria-readonly` is advisory — it tells a screen reader what the state is and
 * does nothing at all to the click — so the refusal is what actually holds.
 * `disabled` was the alternative and is the wrong claim: it says the control
 * is unavailable, and it takes a value somebody is meant to *read* out of the
 * tab order to say it.
 */
export function BooleanField({
  field,
  value,
  onChange,
  onBlur,
  disabled,
}: FieldControlProps<boolean>) {
  const readOnly = field.readOnly === true;
  return (
    <Switch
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
