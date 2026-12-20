"use client";

import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import type { FieldControlProps } from "@/lib/forms/registry";

import { asText, optionsOf } from "./options";

/**
 * One of a few, all visible.
 *
 * The reason to have this as well as SELECT: a radio group shows every option
 * without an interaction, which matters when the choice changes what the rest
 * of the form means. Past about five options it stops being that and becomes a
 * long list, which is what SELECT is for.
 *
 * `readOnly` takes `schema-forms`' second shape. `radiogroup` is one of
 * the roles ARIA defines `aria-readonly` on, so the group announces the state
 * and every option keeps the tab stop it would have lost to `disabled` — which
 * is what this control used to do, and which took the chosen value out of the
 * keyboard's reach to say something that was not true. ARIA announces and
 * refuses nothing, so the refusal is in the handler.
 */
export function RadioField({
  field,
  value,
  onChange,
  onBlur,
  disabled,
}: FieldControlProps<string>) {
  const options = optionsOf(field);
  const readOnly = field.readOnly === true;
  return (
    <RadioGroup
      value={asText(value)}
      disabled={disabled}
      // Stated here as well as inherited from `FormField`, for the reason
      // `BooleanField` states it: a control used outside a form field still
      // has to announce what it is.
      aria-readonly={readOnly || undefined}
      onValueChange={(next) => {
        if (readOnly) return;
        onChange(next);
      }}
      onBlur={onBlur}
      orientation="vertical"
    >
      {options.map((option) => (
        <label key={option.value} className="flex items-center gap-2">
          <RadioGroupItem value={option.value} />
          <span className="text-theme-sm text-foreground-muted">{option.label}</span>
        </label>
      ))}
    </RadioGroup>
  );
}
