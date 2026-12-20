"use client";

import { CheckboxGroup } from "@/components/ui/checkbox-group";
import { Combobox } from "@/components/ui/combobox";
import { TagsInput } from "@/components/ui/tags-input";
import type { FieldControlProps } from "@/lib/forms/registry";

import { asList, optionsOf } from "./options";

/**
 * How many options a multi-select shows as boxes before it becomes a search
 *. Five, the line `RadioField` draws for one-of-few: up to five, every
 * option is readable without an interaction, and past it a column of boxes is
 * a list somebody has to scroll to read.
 */
export const CHECKBOX_GROUP_AT_MOST = 5;

/**
 * Several of a list.
 *
 * **The rule:** at most five options renders a `CheckboxGroup`, and
 * more renders the `Combobox`. The options here are always the field's own
 * static list — a server-searched list is `REFERENCE`, never this — so the
 * count is known before anything renders and the choice cannot flip under the
 * operator's hands. A native multiple select is never an answer: it is
 * operable by almost nobody without a mouse and a manual.
 *
 * `readOnly` is the second shape in both. The combobox presents
 * `combobox` and the boxes present `checkbox`, both roles ARIA defines
 * `aria-readonly` on, so the chosen values keep their tab stops and the change
 * is refused in the handler. `disabled`, which is what this used to do, put
 * the chosen values out of the keyboard's reach to say something else.
 */
export function MultiSelectField({
  field,
  value,
  onChange,
  disabled,
}: FieldControlProps<string[]>) {
  const config = field.config ?? {};
  // Words the operator types rather than picks. A flag on MULTISELECT
  // rather than a type of its own: neither backend's type enum has a tag type,
  // and a registered type nothing can ask for is the declared axis found
  // — the reason `TimePicker` has no registry entry either. The value is the
  // same `string[]` either way, so parsing, emptiness and `required` are
  // MULTISELECT's, unchanged. `config` is read defensively, as bounds are.
  if (config.freeEntry === true) {
    return (
      <TagsInput
        value={asList(value)}
        onValueChange={(next) => onChange(next)}
        max={typeof config.maxItems === "number" ? config.maxItems : undefined}
        placeholder={typeof config.placeholder === "string" ? config.placeholder : undefined}
        disabled={disabled}
        readOnly={field.readOnly === true}
      />
    );
  }
  const options = optionsOf(field);
  if (options.length > 0 && options.length <= CHECKBOX_GROUP_AT_MOST) {
    return (
      <CheckboxGroup
        options={options}
        value={asList(value)}
        disabled={disabled}
        readOnly={field.readOnly === true}
        onValueChange={(next) => onChange(next)}
      />
    );
  }
  return (
    <Combobox
      multiple
      options={options}
      value={asList(value)}
      disabled={disabled}
      readOnly={field.readOnly}
      onValueChange={(next) => onChange(next)}
    />
  );
}
