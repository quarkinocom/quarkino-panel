import * as React from "react";

import type { CatalogState } from "@/catalog/types";
import { FormField } from "@/components/ui/form-field";
import { PhoneInput } from "@/components/ui/phone-input";
import { asField, is, type CatalogRenderer } from "../cell-kit";

/** The same person `FieldCell` fills PHONE with, so the two entries agree. */
const FILLED = "+989123456789";

/**
 * Digits well past what the box can draw. A stored number cannot honestly be
 * this long, which is the point: the overflow cell shows what the control does
 * with a value written by something that never went through it.
 */
const OVERFLOWING = `+98${"9123456789".repeat(4)}`;

function PhoneInputCell({ state, t }: { state: CatalogState; t: (key: string) => string }) {
  const [value, setValue] = React.useState(
    is(state, "filled", "invalid", "disabled", "read-only")
      ? FILLED
      : is(state, "overflow")
        ? OVERFLOWING
        : "",
  );

  return (
    <FormField label={t("phone-label")} {...asField(state, t)}>
      <PhoneInput
        value={value}
        onChange={setValue}
        label={t("phone-code-label")}
        disabled={is(state, "disabled")}
        readOnly={is(state, "read-only")}
      />
    </FormField>
  );
}

export const phoneInputCell: CatalogRenderer = ({ state, t }) => (
  <PhoneInputCell state={state} t={t} />
);
