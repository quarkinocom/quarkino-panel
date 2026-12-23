"use client";

import * as React from "react";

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
  const base = React.useId();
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
      {options.map((option, at) => (
        // An option card, as the design draws a form's radios: the whole card
        // is the target, its label is its name, and its hint describes it
        // rather than lengthening the name read on every arrow key.
        <RadioGroupItem
          key={option.value}
          value={option.value}
          appearance="card"
          aria-labelledby={`${base}-${at}`}
          aria-describedby={option.description ? `${base}-${at}-hint` : undefined}
          className="basis-44"
        >
          <span id={`${base}-${at}`} className="text-theme-sm text-foreground block font-medium">
            {option.label}
          </span>
          {option.description && (
            <span
              id={`${base}-${at}-hint`}
              className="text-theme-xs text-foreground-muted mt-0.5 block"
            >
              {option.description}
            </span>
          )}
        </RadioGroupItem>
      ))}
    </RadioGroup>
  );
}
