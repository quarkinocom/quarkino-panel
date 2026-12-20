"use client";

import { useLocale } from "next-intl";
import * as React from "react";

import { Input, type InputProps } from "@/components/ui/input";
import { cn } from "@/lib/cn";
import { toLocaleDigits } from "@/lib/format";

import {
  applyMaskEdit,
  deletionOf,
  formatMask,
  maskInputMode,
  maskPlaceholder,
  maskValue,
} from "./masked-input-mask";

export interface MaskedInputProps extends Omit<
  InputProps,
  "value" | "defaultValue" | "onChange" | "type" | "maxLength" | "children"
> {
  /**
   * The template. `#` a digit, `X` a hex digit, `A` a letter, `*` either;
   * everything else is a literal the operator never types and the value never
   * carries.
   */
  mask: string;
  /** The value **without** the template's literals. Controlled. */
  value?: string;
  /** The value without the template's literals, for the uncontrolled case. */
  defaultValue?: string;
  /** Called with the value, still without the literals. */
  onValueChange?: (value: string) => void;
  /**
   * Which digits are **drawn**. What is stored is Latin either way.
   *
   * `latin` is the default and the right answer for most templates: a serial,
   * a hardware address or a card number is printed in Latin digits wherever it
   * is printed, and it is read against that print. `locale` draws the reader's
   * digits instead, for an all-digit identifier whose own document prints
   * them. An Iranian national card prints its number in Persian digits. The
   * caret logic does not change, because each digit is one UTF-16 unit in
   * either set, so every position is the same.
   */
  digits?: "latin" | "locale";
  /**
   * `tel` for a phone number's digits, so autofill and assistive
   * technology know what the box holds. A template never takes any other
   * type: every other one brings the platform's own editing, which is what
   * the template replaces.
   */
  type?: "text" | "tel";
}

/**
 * A field whose value is drawn through a fixed template as it is typed.
 *
 * A serial number, a hardware address, a grouped account or reference number: a
 * value with a shape, where the separators are a presentation the operator
 * should not have to type and the panel should not have to store.
 *
 * ## What is stored is what was typed, never what was drawn
 *
 * `value` is the value **without** the template's literals, and `onValueChange`
 * is the only way out of this component — there is deliberately no `onChange`.
 * The rule is the calendar's, one control over: storing the presentation is how
 * `1234 5678` and `12345678` become two records of one thing, and a handler
 * whose `event.target.value` is the drawn string is a handler that reads the
 * presentation by default. So it is not offered.
 *
 * The consequence, which `whenNotToUse` states: this is a **controlled**
 * component and it puts no `name` on anything for a native form to submit. A
 * named visible input would submit the drawn value, which is the whole defect;
 * a hidden twin carrying the raw one would add a second `<input>` to every
 * cell, and the visual gate has already been caught out by exactly that shape.
 *
 * ## An LTR island
 *
 * The drawn value is positional — character 5 *is* a separator — and the bidi
 * algorithm reorders mixed digit-and-letter runs inside a right-to-left
 * paragraph, so `00:1B:44:11:3A:B7` can lay out with its groups reversed. The
 * control therefore sets `dir="ltr"` on its wrapper, which is the answer
 * `PhoneField` already gives its national half. **On the wrapper**, not on the
 * input: an adornment passed as `start` sits in `Input`'s group, which takes
 * the direction around it, so with the direction on the input alone a
 * glyph would sit on the far side of the value it introduces. Pass `dir="rtl"`
 * for a template whose slots hold Persian letters and the whole control
 * mirrors.
 *
 * The face is monospaced, unconditionally: with a positional template the
 * groups then stay in the same columns as the value grows, and a transposed
 * character is findable. `cn()` lets a caller override it.
 */
export const MaskedInput = React.forwardRef<HTMLInputElement, MaskedInputProps>(
  function MaskedInput(
    {
      mask,
      value,
      defaultValue = "",
      onValueChange,
      className,
      dir = "ltr",
      inputMode = maskInputMode(mask),
      placeholder = maskPlaceholder(mask),
      readOnly,
      digits = "latin",
      type = "text",
      ...props
    },
    ref,
  ) {
    const locale = useLocale();
    const draw = (text: string) => (digits === "locale" ? toLocaleDigits(text, locale) : text);
    const controlled = value !== undefined;
    const [internal, setInternal] = React.useState(() => maskValue(defaultValue, mask));

    // Cleaned through the template either way, so a caller handing over
    // lower-case hex or a value with the separators still in it gets what the
    // operator would have got by typing it.
    const raw = maskValue(controlled ? value : internal, mask);
    const { display } = formatMask(raw, mask);

    const node = React.useRef<HTMLInputElement>(null);
    React.useImperativeHandle(ref, () => node.current as HTMLInputElement, []);

    const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
      const box = event.currentTarget;
      const next = applyMaskEdit({
        mask,
        input: box.value,
        caret: box.selectionStart ?? box.value.length,
        previousRaw: raw,
        deleting: deletionOf(
          (event.nativeEvent as InputEvent).inputType,
          box.value.length < display.length,
        ),
      });

      /**
       * The box is written back **here**, before React re-renders.
       *
       * Two edits need it and neither survives waiting for the render. A
       * refused keystroke — a letter into a digit slot — leaves the value
       * unchanged, so there is no render to correct the box in; and a
       * reformatted value assigned to a controlled input resets the selection
       * to the end, which is the caret jump this component exists to not have.
       * Writing the same string React is about to write means React's own
       * update finds the box already correct and leaves the selection alone.
       */
      box.value = draw(next.display);
      box.setSelectionRange(next.caret, next.caret);

      if (next.raw === raw) return;
      if (!controlled) setInternal(next.raw);
      onValueChange?.(next.raw);
    };

    return (
      <div dir={dir}>
        <Input
          ref={node}
          type={type}
          value={draw(display)}
          onChange={handleChange}
          inputMode={inputMode}
          placeholder={draw(placeholder)}
          readOnly={readOnly}
          // A template is not a word, so nothing the browser has learned about
          // this operator's addresses or names belongs in it.
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          className={cn(
            "font-mono",
            // Not a fade. Fading is what `disabled` looks like here, and a
            // read-only field that looks disabled has told the operator the
            // wrong thing — the value stays readable, selectable and in the tab
            // order, and only the pointer stops promising.
            readOnly ? "cursor-default" : undefined,
            className,
          )}
          {...props}
        />
      </div>
    );
  },
);
