import * as React from "react";
import { CATALOG_NOW } from "@/catalog/fixtures";
import type { CatalogState } from "@/catalog/types";
import { Calendar, type DateRangeValue } from "@/components/ui/calendar";
import { ClockProvider } from "@/hooks/useNow";
import { is, type CatalogRenderer } from "../cell-kit";

/**
 * The month `CATALOG_NOW` falls in, in both calendars: 26 August 2026 is
 * 4 Shahrivar 1405, and so is every day through the 31st — which is today
 * here, so the today ring is in every picture.
 */
const MONTH = "2026-08-26";

/** A caller's closures. Data handed in, which is the only way a holiday reaches the grid. */
const CLOSED = new Set(["2026-08-28", "2026-09-04"]);
const refuses = (day: string) => CLOSED.has(day);

function CalendarCell({
  state,
  variant,
}: {
  state: CatalogState;
  variant: Record<string, string>;
}) {
  const filled = is(state, "filled");
  const [single, setSingle] = React.useState<string | null>(filled ? MONTH : null);
  const [range, setRange] = React.useState<DateRangeValue>({
    from: filled ? MONTH : null,
    to: filled ? "2026-09-03" : null,
  });
  const options = {
    defaultMonth: MONTH,
    weekend: variant.weekend === "marked",
    ...(variant.refusal === "bounded"
      ? { min: "2026-08-24", max: "2026-09-12", isDisabled: refuses }
      : {}),
  };
  return (
    // Pinned, because "today" is drawn: a grid whose ring moves with the
    // wall clock is a screenshot that moves with it.
    <ClockProvider now={CATALOG_NOW}>
      {variant.mode === "range" ? (
        <Calendar mode="range" value={range} onValueChange={setRange} {...options} />
      ) : (
        <Calendar value={single} onValueChange={setSingle} {...options} />
      )}
    </ClockProvider>
  );
}

export const calendarCell: CatalogRenderer = ({ state, variant }) => (
  <CalendarCell state={state} variant={variant} />
);
