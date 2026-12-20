import * as React from "react";
import type { CatalogState } from "@/catalog/types";
import { DatePicker } from "@/components/ui/date-picker";
import { FormField } from "@/components/ui/form-field";
import { asField, is, type CatalogRenderer } from "../cell-kit";

/**
 * A mark on a handful of days, from the ISO string the picker hands over.
 *
 * Derived from the day number rather than invented per render, so the cell is
 * the same on every load — a marked calendar whose marks move is a screenshot
 * baseline that moves with it.
 */
const sampleMark = (t: (key: string) => string) => (isoDay: string) => {
  const day = Number(isoDay.slice(-2));
  if (day % 7 === 0) return { node: "•", label: t("status-busy") };
  return null;
};

function DatePickerCell({
  state,
  variant,
  t,
}: {
  state: CatalogState;
  variant: Record<string, string>;
  t: (key: string) => string;
}) {
  const [single, setSingle] = React.useState<string | null>(
    is(state, "filled") ? "2026-03-21" : null,
  );
  const [range, setRange] = React.useState({
    from: is(state, "filled") ? "2026-03-21" : null,
    to: is(state, "filled") ? "2026-04-02" : null,
  });
  return (
    <FormField label={t("region")} {...asField(state, t)}>
      {variant.mode === "range" ? (
        <DatePicker
          mode="range"
          value={range}
          onValueChange={setRange}
          disabled={is(state, "disabled")}
          invalid={is(state, "invalid")}
          dayMark={variant.marks === "shown" ? sampleMark(t) : undefined}
        />
      ) : (
        <DatePicker
          value={single}
          onValueChange={setSingle}
          disabled={is(state, "disabled")}
          invalid={is(state, "invalid")}
          dayMark={variant.marks === "shown" ? sampleMark(t) : undefined}
        />
      )}
    </FormField>
  );
}

export const datePickerCell: CatalogRenderer = ({ state, variant, t }) => (
  <DatePickerCell state={state} variant={variant} t={t} />
);
