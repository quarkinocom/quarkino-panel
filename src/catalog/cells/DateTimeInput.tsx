import * as React from "react";

import type { CatalogState } from "@/catalog/types";
import { DateTimeInput } from "@/components/ui/datetime-input";
import { FormField } from "@/components/ui/form-field";
import { asField, is, type CatalogRenderer } from "../cell-kit";

/** A wall-clock reading with no zone, the shape the control stores. */
const FILLED = "2026-09-22T14:30";

function DateTimeInputCell({ state, t }: { state: CatalogState; t: (key: string) => string }) {
  const [value, setValue] = React.useState<string | null>(
    is(state, "filled", "required", "read-only", "disabled") ? FILLED : null,
  );

  return (
    <FormField label={t("datetime-label")} {...asField(state, t)}>
      <DateTimeInput
        value={value}
        onChange={setValue}
        disabled={is(state, "disabled")}
        readOnly={is(state, "read-only")}
        invalid={is(state, "invalid")}
      />
    </FormField>
  );
}

export const dateTimeInputCell: CatalogRenderer = ({ state, t }) => (
  <DateTimeInputCell state={state} t={t} />
);
