"use client";

import * as React from "react";

import { Input, type InputProps } from "@/components/ui/input";

import { isSlug, slugify } from "./slug-input-value";

export interface SlugInputProps extends Omit<
  InputProps,
  "value" | "defaultValue" | "onChange" | "type" | "start" | "end" | "dir" | "children"
> {
  /** The slug, without the prefix. */
  value: string;
  onChange: (value: string) => void;
  /**
   * The part of the address that is fixed and not typed: `/blog/`. A caller
   * string, Latin by nature, and read as part of the field's description.
   */
  prefix: string;
}

/**
 * The last segment of an address, after a prefix that cannot be edited.
 *
 * **A left-to-right group in both languages.** An address is Latin and its
 * slashes and hyphens change places when a Persian paragraph is allowed to
 * reorder them, so the whole group (prefix and value) sits in a `dir="ltr"`
 * element, which `Input`'s own documentation prescribes for a prefix that
 * belongs to a left-to-right value. The box itself stays one box, with the same
 * height, radius and focus ring as every other field.
 *
 * What is typed is made into a slug as it goes: lower case, spaces and
 * underscores to hyphens, nothing else but letters and digits. A trailing
 * hyphen survives while typing and is trimmed on blur. `isSlug` is what a form
 * asks about the finished value.
 */
export const SlugInput = React.forwardRef<HTMLInputElement, SlugInputProps>(function SlugInput(
  { value, onChange, prefix, onBlur, className, ...props },
  ref,
) {
  return (
    <div dir="ltr" className="w-full">
      <Input
        ref={ref}
        type="text"
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        {...props}
        value={value}
        start={prefix ? { text: prefix } : undefined}
        className={className}
        onChange={(event) => onChange(slugify(event.target.value))}
        onBlur={(event) => {
          const settled = slugify(value, { final: true });
          if (settled !== value) onChange(settled);
          onBlur?.(event);
        }}
      />
    </div>
  );
});

export { isSlug };
