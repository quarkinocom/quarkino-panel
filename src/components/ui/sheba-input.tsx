"use client";

import { useTranslations } from "next-intl";
import * as React from "react";

import { MaskedInput, type MaskedInputProps } from "@/components/ui/masked-input";
import { checkedFieldProps, digitsFromPaste } from "@/components/ui/checked-field";
import { isSheba, shebaBank } from "@/lib/locale/ir/identifiers";

/** The 24 digits after `IR`, grouped the way a Sheba is printed. */
const SHEBA_MASK = "## #### #### #### #### #### ##";
const DIGITS = 24;
/**
 * Not a word, and so not in `messages/*.json`: it is ISO 3166's country code,
 * which ISO 13616 makes the first two characters of every Sheba, in every
 * language.
 */
const PREFIX = "IR";

export interface ShebaInputProps extends Omit<
  MaskedInputProps,
  "mask" | "value" | "defaultValue" | "onValueChange" | "start" | "inputMode"
> {
  /** `IR` and the digits typed so far, or `""`. What a form stores. */
  value: string;
  /** Called with `IR` and the digits, never with the spaces that are drawn. */
  onValueChange: (value: string) => void;
}

/**
 * A Sheba number: `IR` and 24 digits, grouped, checked, and naming the bank
 *.
 *
 * It composes three things that already exist rather than drawing a field of
 * its own. `MaskedInput` draws the groups and keeps the caret where it was,
 * which is the defect the reference component has: it re-slices the value on
 * every keystroke, so typing 1, 2, 3 gives IR1, IR2, IR3. `Input`'s `start`
 * adornment carries the fixed `IR`, and the identifiers module checks it.
 *
 * - **An LTR island.** `MaskedInput` is `dir="ltr"` by default, because a
 *   positional value must not be reordered inside a Persian paragraph.
 * - **The error waits for the 24th digit.** A number half typed is not wrong
 *   yet, and a red edge on the second keystroke only tells somebody they have
 *   not finished.
 * - **The bank is a description, announced once.** It is written into a
 *   polite live region beside the field and joined to the input's
 *   `aria-describedby`, so a screen reader hears it when it changes, and not
 *   on every keystroke. It is a label and never a verdict: a valid Sheba whose
 *   code is not in the table names no bank and is still valid.
 * - **Paste is cleaned here.** `IR`, spaces, dashes and Persian digits are
 *   taken out of a pasted Sheba before the template sees it, and a paste
 *   replaces the value: a Sheba is copied whole from a statement or a message,
 *   not assembled from pieces.
 */
export const ShebaInput = React.forwardRef<HTMLInputElement, ShebaInputProps>(function ShebaInput(
  { value, onValueChange, invalid, onPaste, "aria-describedby": describedBy, ...props },
  ref,
) {
  const t = useTranslations("sheba-input");
  const banks = useTranslations("ir-bank");
  const statusId = React.useId();

  const digits = value.replace(/^IR/i, "");
  const complete = digits.length === DIGITS;
  const sheba = `IR${digits}`;
  const valid = complete && isSheba(sheba);
  const bank = valid ? shebaBank(sheba) : null;
  const checked = checkedFieldProps({
    complete,
    valid,
    failure: t("invalid"),
    found: bank ? banks(bank) : "",
    statusId,
    describedBy,
  });

  return (
    <div>
      <MaskedInput
        ref={ref}
        {...props}
        mask={SHEBA_MASK}
        inputMode="numeric"
        value={digits}
        onValueChange={(next) => onValueChange(next ? `IR${next}` : "")}
        start={{ text: PREFIX }}
        {...checked.input}
        invalid={invalid || checked.input.invalid}
        onPaste={(event) => {
          onPaste?.(event);
          if (event.defaultPrevented) return;
          event.preventDefault();
          const pasted = digitsFromPaste(
            event.clipboardData.getData("text").replace(/^\s*IR/i, ""),
            DIGITS,
          );
          onValueChange(pasted ? `IR${pasted}` : "");
        }}
      />
      <p {...checked.status} />
    </div>
  );
});
