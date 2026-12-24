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
      orientation="horizontal"
      className="gap-3"
    >
      {options.map((option) => (
        // An option card, as the design draws a form's radios: the whole card
        // is the target, and all it says is its name. Naming it by the label
        // alone left the hint out, and what is seen on a control has to be in
        // its name for somebody who works by voice (WCAG 2.5.3).
        <RadioGroupItem
          key={option.value}
          value={option.value}
          appearance="card"
          className="basis-44"
        >
          <span className="text-theme-sm text-foreground block font-medium">{option.label}</span>
          {option.description && (
            <>
              {/* Between the two in the name; on screen they are two lines. */}{" "}
              <span className="text-theme-xs text-foreground-muted mt-0.5 block">
                {option.description}
              </span>
            </>
          )}
        </RadioGroupItem>
      ))}
    </RadioGroup>
  );
}
