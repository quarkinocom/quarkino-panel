import * as React from "react";

import type { CatalogState } from "@/catalog/types";
import { FormField } from "@/components/ui/form-field";
import { ShebaInput } from "@/components/ui/sheba-input";
import { asField, is, type CatalogRenderer } from "../cell-kit";

/**
 * Computed from the published algorithm, not taken from a real account: a
 * valid Bank Melli code (017) with invented account digits, a copy of it with
 * one check digit changed, and the first ten digits of it.
 */
const VALID = "IR110170000000123456789001";
const MISTYPED = "IR120170000000123456789001";
const HALF = "IR1101700000";

function ShebaInputCell({ state, t }: { state: CatalogState; t: (key: string) => string }) {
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
    // The invalid cell shows the component's own verdict, which is the point
    // of the entry, so the catalogue's generic field error is not added to it.
    <FormField label={t("sheba-label")} {...asField(state, t)} error={undefined}>
      <ShebaInput
        value={value}
        onValueChange={setValue}
        disabled={is(state, "disabled")}
        readOnly={is(state, "read-only")}
      />
    </FormField>
  );
}

export const shebaInputCell: CatalogRenderer = ({ state, t }) => (
  <ShebaInputCell state={state} t={t} />
);
