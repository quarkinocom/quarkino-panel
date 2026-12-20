import * as React from "react";

import type { CatalogState } from "@/catalog/types";
import { FormField } from "@/components/ui/form-field";
import { TimePicker } from "@/components/ui/time-picker";

import { asField, is, type CatalogRenderer } from "../cell-kit";

function TimePickerCell({
  state,
  variant,
  t,
}: {
  state: CatalogState;
  variant: Record<string, string>;
  t: (key: string) => string;
}) {
  // A fixed time rather than the clock: a cell that reads `new Date()` is a
  // screenshot baseline that moves on its own, and a server and a browser that
  // disagree about "now" hydrate into a mismatch.
  const bounded = variant.bounds === "office-hours";
  // Under bounds, `invalid` is a value outside them rather than the forced
  // edge, so the cell shows the range line the component writes.
  const [time, setTime] = React.useState<string | null>(
    is(state, "filled", "read-only") ? "14:30" : bounded && is(state, "invalid") ? "20:15" : null,
  );

  // Under bounds the component says what is wrong itself, so the field's own
  // generic error would be a second message about the same value.
  const field = { ...asField(state, t), ...(bounded ? { error: undefined } : {}) };

  return (
    <FormField label={t("region")} {...field}>
      <TimePicker
        mode={variant.mode === "input" ? "input" : "picker"}
        value={time}
        onValueChange={setTime}
        min={bounded ? "09:00" : undefined}
        max={bounded ? "18:00" : undefined}
        readOnly={is(state, "read-only")}
        disabled={is(state, "disabled")}
        invalid={!bounded && is(state, "invalid")}
      />
    </FormField>
  );
}

export const timePickerCell: CatalogRenderer = ({ state, variant, t }) => (
  <TimePickerCell state={state} variant={variant} t={t} />
);
