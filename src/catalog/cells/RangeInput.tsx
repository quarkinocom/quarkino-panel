import * as React from "react";

import type { CatalogState } from "@/catalog/types";
import { FormField } from "@/components/ui/form-field";
import { RangeInput, type NumberRange } from "@/components/ui/range-input";
import { asField, is, type CatalogRenderer } from "../cell-kit";

const FILLED: NumberRange = { from: 10, to: 500 };
/** A start past the end, which is what the invalid cell is about. */
const REVERSED: NumberRange = { from: 900, to: 20 };
const OVERFLOWING: NumberRange = { from: 1.23456789e50, to: 9.87654321e50 };

function RangeInputCell({ state, t }: { state: CatalogState; t: (key: string) => string }) {
  const [value, setValue] = React.useState<NumberRange>(
    is(state, "invalid")
      ? REVERSED
      : is(state, "filled", "required", "read-only", "disabled")
        ? FILLED
        : is(state, "overflow")
          ? OVERFLOWING
          : { from: null, to: null },
  );

  return (
    <FormField label={t("range-label")} {...asField(state, t)}>
      <RangeInput
        value={value}
        onChange={setValue}
        min={0}
        unit={t("input-unit")}
        disabled={is(state, "disabled")}
        readOnly={is(state, "read-only")}
      />
    </FormField>
  );
}

export const rangeInputCell: CatalogRenderer = ({ state, t }) => (
  <RangeInputCell state={state} t={t} />
);
