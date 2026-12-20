import * as React from "react";

import type { CatalogState } from "@/catalog/types";
import { FormField } from "@/components/ui/form-field";
import { NumberInput } from "@/components/ui/number-input";
import { asField, is, type CatalogRenderer } from "../cell-kit";

/** A quantity somebody would plausibly step to. */
const FILLED = 12;

/**
 * A number far wider than the box, and one no press could have produced — the
 * point of the overflow cell being what the control does with a value that
 * arrived from somewhere other than this control.
 *
 Sixteen digits was the first attempt and it was not enough: measured in the
 * browser, `۱۲۳٬۴۵۶٬۷۸۹٬۰۱۲٬۳۴۵` fits inside a 313px cell with room to spare,
 * `input.scrollWidth` then equals its `clientWidth`, and the state gate reports
 * a cell called `overflow` that overflows nothing. Which is exactly what
 * turned that rule on for.
 *
 * Thirty-one digits was not enough either, and the reason is worth writing
 * down: **the two grids are different widths.** The stepper takes 104px of the
 * cell for its two controls, so a value overflows there and fits in the grid
 * beside it — one combination sound and the next one silent, which is the
 * shape of both defects found. The fixture has to clear the *wider* of
 * the two.
 */
const OVERFLOWING = 1.23456789e50;

function NumberInputCell({
  state,
  variant,
  t,
}: {
  state: CatalogState;
  variant: Record<string, string>;
  t: (key: string) => string;
}) {
  // An amount, under `aid: words`: one the words line is worth reading
  // for, and under `invalid` one below the floor, so the line says the floor.
  const amount = variant.aid === "words";
  const [value, setValue] = React.useState<number | null>(
    amount && is(state, "filled", "required")
      ? 12_500_000
      : amount && is(state, "invalid")
        ? 50
        : is(state, "filled", "invalid", "required")
          ? FILLED
          : is(state, "overflow")
            ? OVERFLOWING
            : // `disabled` and `read-only` are left empty on purpose, the way the
              // `Input` entry leaves them: with a value in them they are a filled
              // field wearing an attribute nothing in the cell measurement reads,
              // and the two cells become one.
              null,
  );

  return (
    <FormField
      label={amount ? t("amount") : t("quantity")}
      {...asField(state, t)}
      // The words line says what is wrong itself, in words; the field's own
      // generic error would be a second message about the same value.
      {...(amount ? { error: undefined } : {})}
    >
      <NumberInput
        value={value}
        onChange={setValue}
        unit={amount ? t("amount-unit") : undefined}
        words={amount}
        presets={amount ? [100_000, 1_000_000, 10_000_000] : undefined}
        min={amount ? 100_000 : 0}
        step={1}
        controls={variant.controls === "stepper"}
        placeholder={t("placeholder")}
        disabled={is(state, "disabled")}
        readOnly={is(state, "read-only")}
      />
    </FormField>
  );
}

export const numberInputCell: CatalogRenderer = ({ state, variant, t }) => (
  <NumberInputCell state={state} variant={variant} t={t} />
);
