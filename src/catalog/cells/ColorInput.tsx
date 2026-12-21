import * as React from "react";

import type { CatalogState } from "@/catalog/types";
import { ColorInput } from "@/components/ui/color-input";
import { FormField } from "@/components/ui/form-field";
import { normaliseColor } from "@/lib/forms/color";
import { asField, is, type CatalogRenderer } from "../cell-kit";

/**
 * A colour as the control writes it, built through `normaliseColor` so the cell
 * holds no hex literal of its own. The invalid cell is the same field with text
 * that is not a colour, so the error and the red box are about something real;
 * the overflow cell is text far past the box.
 */
const FILLED = normaliseColor("4F46E5") ?? "";
const NOT_A_COLOR = "4F46";
const OVERFLOWING = "4F46E5 ".repeat(8).trim();

function ColorInputCell({ state, t }: { state: CatalogState; t: (key: string) => string }) {
  const [value, setValue] = React.useState(
    is(state, "invalid")
      ? NOT_A_COLOR
      : is(state, "filled", "required", "read-only", "disabled")
        ? FILLED
        : is(state, "overflow")
          ? OVERFLOWING
          : "",
  );

  return (
    <FormField label={t("color-label")} {...asField(state, t)}>
      <ColorInput
        value={value}
        onChange={setValue}
        disabled={is(state, "disabled")}
        readOnly={is(state, "read-only")}
      />
    </FormField>
  );
}

export const colorInputCell: CatalogRenderer = ({ state, t }) => (
  <ColorInputCell state={state} t={t} />
);
