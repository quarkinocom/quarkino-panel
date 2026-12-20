"use client";

import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import type { FieldControlProps } from "@/lib/forms/registry";

import { asText, optionsOf } from "./options";

/**
 * One of a list, through the native control.
 *
 * `NativeSelect` is the panel's default picker and stays it: correct
 * semantics, keyboard behaviour and typeahead for free, and on a phone it
 * opens the platform picker, which no recreation matches. A schema-driven form
 * has no idea how long the list is, and the native control is the one that
 * copes with both four options and four hundred.
 *
 * `readOnly` is the one place that costs the native control something.
 * A `<select>` ignores the `readonly` attribute, and leaving the popup open
 * while refusing what it returns is a worse lie than `disabled` was — the list
 * appears, an operator picks from it, and nothing happens, in a popup the
 * design system cannot reach to mark. So it renders the value instead, which
 * is `schema-forms`' third shape, **through the first shape's mechanism**: a
 * read-only text input rather than a `<span>`, so the value keeps the tab stop
 * shape 3 normally costs, stays selectable and copyable, and announces itself
 * from the platform. A read-only `SELECT`, `DATE`, `PHONE` and `TEXT` are then
 * the same object on screen, which is what made the treatment uniform.
 */
export function SelectField({
  field,
  value,
  onChange,
  onBlur,
  disabled,
}: FieldControlProps<string>) {
  const options = optionsOf(field);

  if (field.readOnly) {
    const chosen = options.find((option) => option.value === asText(value));
    // The label, not the stored value: a select shows the label, and a
    // read-only field that suddenly shows an internal code has changed what it
    // is reporting. Falls back to the raw value where the option list does not
    // contain it — which is a stale record rather than a reason to show
    // nothing.
    return <Input readOnly value={chosen?.label ?? asText(value)} />;
  }

  return (
    <NativeSelect
      value={asText(value)}
      disabled={disabled}
      onChange={(event) => onChange(event.target.value)}
      onBlur={onBlur}
    >
      {/* An empty option, so an optional field can be un-answered. Without it
          the first option is silently the answer to a question nobody read. */}
      <option value="" disabled={field.required} />
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </NativeSelect>
  );
}
