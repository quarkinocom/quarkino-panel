"use client";

import { useTranslations } from "next-intl";
import * as React from "react";

import { checkedFieldProps, digitsFromPaste } from "@/components/ui/checked-field";
import { Input } from "@/components/ui/input";
import { MaskedInput, type MaskedInputProps } from "@/components/ui/masked-input";
import { cardBank, isCardNumber, maskCardNumber } from "@/lib/locale/ir/identifiers";

/** Sixteen digits in fours, as the card prints them. */
const CARD_MASK = "#### #### #### ####";
const DIGITS = 16;

export interface CardNumberInputProps extends Omit<
  MaskedInputProps,
  "mask" | "value" | "defaultValue" | "onValueChange" | "inputMode" | "digits" | "autoComplete"
> {
  /** The digits typed so far, in Latin. */
  value: string;
  /** Called with the digits, never with the spaces that are drawn. */
  onValueChange: (value: string) => void;
}

/**
 * A card number: sixteen digits in fours, Luhn-checked once complete, naming
 * the issuing bank from its first six digits.
 *
 * - **Latin digits, as the card prints them**, which is `MaskedInput`'s
 *   default. The reader compares the field with the card.
 * - **`autocomplete="cc-number"`**, so the browser's own saved cards are
 *   offered. That store is the browser's and the person's, not the panel's.
 * - **The panel keeps nothing.** The value is not logged, not put in a `data-`
 *   attribute, not cached, and not in the URL. It lives in the caller's state
 *   until the caller sends it, and `security-review` holds a caller to the
 *   same.
 * - **Read-only shows the first six and the last four**, which is what PCI DSS
 *   allows a screen to display. A value that is being shown rather than
 *   collected has no reason to show the rest. It is a read-only `Input`, so
 *   it stays focusable and selectable, which is `schema-forms`' third shape.
 * - **The error waits for the sixteenth digit**, and the bank is a label in the
 *   status line (`checked-field.ts`). A valid card whose prefix is not in the
 *   dated table names no bank and is still valid.
 */
export const CardNumberInput = React.forwardRef<HTMLInputElement, CardNumberInputProps>(
  function CardNumberInput(
    { value, onValueChange, invalid, onPaste, readOnly, "aria-describedby": describedBy, ...props },
    ref,
  ) {
    const t = useTranslations("card-number-input");
    const banks = useTranslations("ir-bank");
    const statusId = React.useId();

    const complete = value.length === DIGITS;
    const valid = complete && isCardNumber(value);
    const bank = valid ? cardBank(value) : null;
    const checked = checkedFieldProps({
      complete,
      valid,
      failure: t("invalid"),
      found: bank ? banks(bank) : "",
      statusId,
      describedBy,
    });

    if (readOnly) {
      return (
        <div dir="ltr">
          <Input
            ref={ref}
            {...props}
            readOnly
            value={maskCardNumber(value) ?? ""}
            aria-describedby={describedBy}
            className="font-mono"
          />
        </div>
      );
    }

    return (
      <div>
        <MaskedInput
          ref={ref}
          {...props}
          mask={CARD_MASK}
          inputMode="numeric"
          autoComplete="cc-number"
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
