"use client";

import * as React from "react";

import { Checkbox } from "@/components/ui/checkbox";
import { useFieldSetDisabled } from "@/components/ui/field-set";
import { FormFieldBoundary, useFormField, useFormFieldLabelId } from "@/components/ui/form-field";
import { cn } from "@/lib/cn";

export interface CheckboxGroupOption {
  value: string;
  /** Already translated, or the server's own text. */
  label: React.ReactNode;
  /** A line under the label, associated with the box rather than printed near it. */
  description?: React.ReactNode;
  disabled?: boolean;
}

export interface CheckboxGroupProps extends Omit<
  React.ComponentPropsWithoutRef<"fieldset">,
  "onChange" | "defaultValue" | "value" | "children"
> {
  options: readonly CheckboxGroupOption[];
  value?: readonly string[];
  defaultValue?: readonly string[];
  /** Always in the options' order, whatever order they were ticked in. */
  onValueChange?: (value: string[]) => void;
  /**
   * The group's name, as its `<legend>`. Needed outside a `FormField` and
   * refused inside one, where the field's label already names the group: two
   * names for one group is one too many.
   */
  legend?: React.ReactNode;
  /**
   * `schema-forms`' second shape: every box keeps its tab stop and announces
   * the state through `aria-readonly`, and a change is refused in the handler,
   * because ARIA announces and refuses nothing.
   */
  readOnly?: boolean;
  orientation?: "vertical" | "horizontal";
}

/**
 * Several of a few, all visible.
 *
 * `RadioGroup` has always covered one-of-few. Several-of-few had nothing:
 * `MultiSelectField` went through `Combobox`, which is a search box and a list
 * for three options, and a bare `Checkbox` has no line for what an option
 * means.
 *
 * **A `<fieldset>`, not a `div` with `role="group"`**, because that is what
 * `<fieldset>` is — the grouping is the platform's, and `disabled` on it
 * reaches every box with no JavaScript. It is named by its `legend` standing
 * alone and by the field's label inside a `FormField`. Its parts sit behind a
 * `FormFieldBoundary`: the group is the field, and each box is wired to its
 * own label and its own description.
 *
 * Not for many options. Past about five a column of boxes is a list somebody
 * has to scroll to read, and that is what `Combobox` is for — the same line
 * `RadioField` draws for a radio group, and the rule `MultiSelectField`
 * applies.
 */
export const CheckboxGroup = React.forwardRef<HTMLFieldSetElement, CheckboxGroupProps>(
  function CheckboxGroup(
    {
      options,
      value,
      defaultValue,
      onValueChange,
      legend,
      readOnly = false,
      orientation = "vertical",
      disabled,
      className,
      ...props
    },
    ref,
  ) {
    const field = useFormField({ role: "group" });
    const labelId = useFormFieldLabelId();
    const inFieldSet = useFieldSetDisabled();
    const base = React.useId();

    const [uncontrolled, setUncontrolled] = React.useState<readonly string[]>(defaultValue ?? []);
    const chosen = new Set(value ?? uncontrolled);

    const toggle = (option: string, on: boolean) => {
      if (readOnly) return;
      const next = options
        .map((entry) => entry.value)
        .filter((entry) => (entry === option ? on : chosen.has(entry)));
      if (value === undefined) setUncontrolled(next);
      onValueChange?.(next);
    };

    const groupDisabled = disabled ?? field.disabled ?? inFieldSet;

    return (
      <fieldset
        ref={ref}
        // The field's wiring, minus the parts that belong to a single control:
        // the group is named by the label rather than pointed at by it, and
        // neither `required` nor `readonly` is an attribute a group can carry
        // — each box announces its own.
        id={field.id}
        aria-describedby={field["aria-describedby"]}
        aria-invalid={field["aria-invalid"]}
        aria-labelledby={legend ? undefined : labelId}
        disabled={groupDisabled}
        {...props}
        // `min-w-0` for `FieldSet`'s reason: a fieldset refuses to shrink
        // below its widest child on its own.
        className={cn("min-w-0", className)}
      >
        {legend && (
          <legend className="text-theme-sm text-foreground mb-3 font-medium">
            <span dir="auto">{legend}</span>
          </legend>
        )}
        <FormFieldBoundary>
          <div
            className={cn(
              orientation === "vertical" ? "flex flex-col gap-3" : "flex flex-wrap gap-x-6 gap-y-3",
            )}
          >
            {options.map((option, index) => {
              const id = `${base}-${index}`;
              const descriptionId = option.description ? `${id}-description` : undefined;
              const optionDisabled = groupDisabled || option.disabled;
              return (
                <div key={option.value} className="flex items-start gap-3">
                  <Checkbox
                    id={id}
                    checked={chosen.has(option.value)}
                    onCheckedChange={(next) => toggle(option.value, next === true)}
                    disabled={optionDisabled}
                    aria-readonly={readOnly || undefined}
                    aria-describedby={descriptionId}
                    // The box is 20px and the first line of text is taller;
                    // this puts the box on that line rather than above it.
                    className="mt-0.5"
                  />
                  <div className="min-w-0">
                    <label
                      htmlFor={id}
                      className={cn(
                        "text-theme-sm block",
                        optionDisabled
                          ? "text-foreground-subtle cursor-not-allowed"
                          : "text-foreground cursor-pointer",
                      )}
                    >
                      <span dir="auto">{option.label}</span>
                    </label>
                    {option.description && (
                      <p
                        id={descriptionId}
                        className="text-theme-xs text-foreground-subtle leading-prose mt-0.5"
                      >
                        <span dir="auto">{option.description}</span>
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </FormFieldBoundary>
      </fieldset>
    );
  },
);
