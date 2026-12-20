import * as React from "react";

import type { CatalogState } from "@/catalog/types";
import { CardNumberInput } from "@/components/ui/card-number-input";
import { FormField } from "@/components/ui/form-field";
import { asField, is, type CatalogRenderer } from "../cell-kit";

/**
 * Computed with the Luhn check, and no real card: a Bank Melli prefix with
 * invented digits, the same with its last digit changed, and its first eight.
 */
const VALID = "6037991234567893";
const MISTYPED = "6037991234567894";
const HALF = "60379912";

function CardNumberInputCell({ state, t }: { state: CatalogState; t: (key: string) => string }) {
  const [value, setValue] = React.useState(
    is(state, "invalid")
      ? MISTYPED
      : is(state, "partial")
        ? HALF
        : is(state, "filled", "disabled", "read-only")
          ? VALID
          : "",
  );
  return (
    // The invalid cell shows the field's own verdict, so the catalogue's
    // generic field error is not added to it.
    <FormField label={t("card-label")} {...asField(state, t)} error={undefined}>
      <CardNumberInput
        value={value}
        onValueChange={setValue}
        disabled={is(state, "disabled")}
        readOnly={is(state, "read-only")}
      />
    </FormField>
  );
}

export const cardNumberInputCell: CatalogRenderer = ({ state, t }) => (
  <CardNumberInputCell state={state} t={t} />
);
