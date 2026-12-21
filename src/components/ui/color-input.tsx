"use client";

import { useTranslations } from "next-intl";
import * as React from "react";

import { useFormField } from "@/components/ui/form-field";
import { Input, type InputProps } from "@/components/ui/input";
import { cn } from "@/lib/cn";
import { toLatinDigits } from "@/lib/format";
import { normaliseColor, pickerColor } from "@/lib/forms/color";

export interface ColorInputProps extends Omit<
  InputProps,
  "value" | "defaultValue" | "onChange" | "type" | "start" | "end" | "dir" | "children"
> {
  /** `#RRGGBB`, or whatever is being typed. The empty string is no colour. */
  value: string;
  /** Called with the text as typed, and with `#RRGGBB` once it is a colour. */
  onChange: (value: string) => void;
}

/**
 * A colour: a swatch that opens the platform's picker, and the hex beside it.
 *
 * **The text is the value and the swatch is a view of it.** An operator pasting
 * a brand colour out of a document needs a box to paste into, and one choosing
 * by eye needs the picker; each writes the other. Typing is left alone until it
 * is complete, so `#4a` is not rewritten under the caret, and on blur a colour
 * settles into `#RRGGBB` while text that is not one stays as typed and is
 * marked invalid rather than discarded.
 *
 * The swatch is a real `<input type="color">` laid over its own preview, so it
 * has a name, a tab stop and the platform's own keyboard behaviour for free.
 * Read-only and disabled draw the preview alone: nothing on screen offers to
 * change a value that cannot be changed.
 *
 * The hex is a Latin identifier, so the input is `dir="ltr"` and its value
 * sits at the page's reading start. Persian digits are folded to Latin as they
 * are typed.
 */
export const ColorInput = React.forwardRef<HTMLInputElement, ColorInputProps>(function ColorInput(
  { value, onChange, onBlur, disabled, readOnly, invalid, className, ...props },
  ref,
) {
  const t = useTranslations("color-input");
  const { "aria-readonly": inherited, disabled: inheritedDisabled } = useFormField({
    role: "textbox",
  });
  const isReadOnly = readOnly ?? Boolean(inherited);
  const isDisabled = disabled ?? Boolean(inheritedDisabled);

  const colour = normaliseColor(value);
  const wrong = value.trim() !== "" && colour === null;

  const preview = (
    <span
      aria-hidden="true"
      className={cn(
        "rounded-item border-border-strong block size-6 shrink-0 border",
        !colour && "bg-surface-sunken",
      )}
      // The one inline style: the value is the operator's data, not a token,
      // and no class can name an arbitrary colour.
      style={colour ? { backgroundColor: colour } : undefined}
    />
  );

  const swatch =
    isReadOnly || isDisabled
      ? { icon: preview }
      : {
          action: (
            <span className="rounded-item focus-within:outline-ring relative flex shrink-0 focus-within:outline-2 focus-within:outline-offset-2">
              {preview}
              <input
                type="color"
                aria-label={t("pick")}
                value={pickerColor(value)}
                onChange={(event) => onChange(normaliseColor(event.target.value) ?? "")}
                className="absolute inset-0 size-full cursor-pointer opacity-0"
              />
            </span>
          ),
        };

  return (
    <Input
      ref={ref}
      type="text"
      dir="ltr"
      valueStart="page"
      autoComplete="off"
      spellCheck={false}
      maxLength={7}
      placeholder={t("placeholder")}
      {...props}
      value={value}
      disabled={isDisabled || undefined}
      readOnly={isReadOnly}
      start={swatch}
      invalid={wrong || invalid}
      // Only when wrong: an explicit `undefined` would overwrite the
      // `aria-invalid` an enclosing `FormField` hands the input.
      {...(wrong ? { "aria-invalid": true } : {})}
      className={cn("font-mono", className)}
      onChange={(event) => onChange(toLatinDigits(event.target.value))}
      onBlur={(event) => {
        // Settle a finished colour into its one spelling.
        if (colour && colour !== value) onChange(colour);
        onBlur?.(event);
      }}
    />
  );
});
