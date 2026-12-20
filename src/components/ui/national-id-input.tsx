"use client";

import { useTranslations } from "next-intl";
import * as React from "react";

import { checkedFieldProps, digitsFromPaste } from "@/components/ui/checked-field";
import { MaskedInput, type MaskedInputProps } from "@/components/ui/masked-input";
import { isNationalId } from "@/lib/locale/ir/identifiers";

/** The grouping the national card prints: three, six, one. */
const NATIONAL_ID_MASK = "###-######-#";
const DIGITS = 10;

export interface NationalIdInputProps extends Omit<
  MaskedInputProps,
  "mask" | "value" | "defaultValue" | "onValueChange" | "inputMode" | "digits"
> {
  /** The digits typed so far, in Latin, leading zeros kept. What a form stores. */
  value: string;
  /** Called with the digits, in Latin, never with the hyphens that are drawn. */
  onValueChange: (value: string) => void;
}

/**
 * An Iranian national ID: ten digits in the card's 3-6-1 grouping, checked
 *.
 *
 * - **A string, not a number.** The leading zeros are part of the ID, and
 *   `0012345679` stored as a number is somebody else's.
 * - **Drawn in the reader's digits, stored in Latin.** The national card prints
 *   its number in Persian digits, so a Persian reader compares the field with
 *   the card digit for digit. `MaskedInput`'s `digits="locale"` draws them,
 *   and the caret does not move, because each digit is one UTF-16 unit in
 *   either set.
 * - **Caret-safe.** The reference component reformats on every keystroke and
 *   throws the caret to the end. `MaskedInput` exists to not do that.
 * - **The error waits for the tenth digit,** as `ShebaInput`'s waits for the
 *   24th, and is announced through the same status line (`checked-field.ts`).
 */
export const NationalIdInput = React.forwardRef<HTMLInputElement, NationalIdInputProps>(
  function NationalIdInput(
    { value, onValueChange, invalid, onPaste, "aria-describedby": describedBy, ...props },
    ref,
  ) {
    const t = useTranslations("national-id-input");
    const statusId = React.useId();

    const complete = value.length === DIGITS;
    const checked = checkedFieldProps({
      complete,
      valid: complete && isNationalId(value),
      failure: t("invalid"),
      statusId,
      describedBy,
    });

    return (
      <div>
        <MaskedInput
          ref={ref}
          {...props}
          mask={NATIONAL_ID_MASK}
          digits="locale"
          inputMode="numeric"
          value={value}
          onValueChange={onValueChange}
          {...checked.input}
          invalid={invalid || checked.input.invalid}
          onPaste={(event) => {
            onPaste?.(event);
            if (event.defaultPrevented) return;
            event.preventDefault();
            onValueChange(digitsFromPaste(event.clipboardData.getData("text"), DIGITS));
          }}
        />
        <p {...checked.status} />
      </div>
    );
  },
);
