import * as React from "react";

import type { CatalogState } from "@/catalog/types";
import { FormField } from "@/components/ui/form-field";
import { NationalIdInput } from "@/components/ui/national-id-input";
import { asField, is, type CatalogRenderer } from "../cell-kit";

/**
 * Computed from the published check, and nobody's: a valid ID with leading
 * zeros, the same with its check digit off by one, and its first five digits.
 */
const VALID = "0012345679";
const MISTYPED = "0012345678";
const HALF = "00123";

function NationalIdInputCell({ state, t }: { state: CatalogState; t: (key: string) => string }) {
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
    <FormField label={t("national-id-label")} {...asField(state, t)} error={undefined}>
      <NationalIdInput
        value={value}
        onValueChange={setValue}
        disabled={is(state, "disabled")}
        readOnly={is(state, "read-only")}
      />
    </FormField>
  );
}

export const nationalIdInputCell: CatalogRenderer = ({ state, t }) => (
  <NationalIdInputCell state={state} t={t} />
);
