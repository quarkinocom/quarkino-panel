import * as React from "react";

import type { CatalogState } from "@/catalog/types";
import { FormField } from "@/components/ui/form-field";
import { OneTimeCodeInput, type OneTimeCodeMode } from "@/components/ui/one-time-code-input";
import { asField, is, type CatalogRenderer } from "../cell-kit";

/** A code somebody would plausibly have just been sent, per mode. */
const FILLED: Record<OneTimeCodeMode, string> = {
  digits: "482915",
  alphanumeric: "K7Q2XM",
};

/**
 * The length that makes the row reshape rather than fit.
 *
 * Measured rather than guessed: the catalogue's preview cell is ~296px wide
 * with `p-4`, so about 264px of content. Six boxes at a 36px floor plus five
 * 8px gaps is 256 and fits on one line; twelve is 472 and cannot, so the row
 * wraps to two and the cell grows — which is `responsive`'s reshape-rather-
 * than-shrink applied to a control whose length is a caller's choice.
 *
 * It is also what makes the state demonstrate itself: `height > default + 2`
 * and a different element count are both true, where a row that merely
 * squeezed its boxes narrower would be a cell called `overflow` that overflows
 * nothing.
 */
const OVERFLOWING_LENGTH = 12;

function OneTimeCodeInputCell({
  state,
  variant,
  t,
}: {
  state: CatalogState;
  variant: Record<string, string>;
  t: (key: string) => string;
}) {
  const mode = variant.mode as OneTimeCodeMode;
  const length = is(state, "overflow") ? OVERFLOWING_LENGTH : 6;

  const [value, setValue] = React.useState(
    // `default`, `disabled`, `read-only` and `overflow` start empty, the way
    // `NumberInput` and `Input` leave theirs: a filled `disabled` cell is a
    // filled cell wearing an attribute, and the two stop being two states.
    // They still differ — `markers` counts the `disabled` and `readonly`
    // attributes, and `FormField` draws the lock beside the label — and
    // `overflow` differs by having twice the boxes.
    is(state, "filled", "invalid", "required") ? FILLED[mode] : "",
  );

  return (
    <FormField label={t("code-label")} {...asField(state, t)}>
      <OneTimeCodeInput
        value={value}
        onChange={setValue}
        length={length}
        mode={mode}
        disabled={is(state, "disabled")}
        readOnly={is(state, "read-only")}
      />
    </FormField>
  );
}

export const oneTimeCodeInputCell: CatalogRenderer = ({ state, variant, t }) => (
  <OneTimeCodeInputCell state={state} variant={variant} t={t} />
);
