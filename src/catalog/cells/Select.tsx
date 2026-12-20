import { Circle, Square, Triangle } from "lucide-react";
import * as React from "react";

import { FormField } from "@/components/ui/form-field";
import {
  Select,
  SelectContent,
  SelectDot,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { statusTones } from "@/components/ui/status-chip";
import type { CatalogState } from "@/catalog/types";
import { asField, cycle, is, nth, options, type CatalogRenderer } from "../cell-kit";

interface CellOption {
  value: string;
  label: string;
  adornment?: React.ReactNode;
}

/**
 * Three shapes, not one shape three times.
 *
 * The icon variant exists to show that `adornment` takes any node, and the
 * cheapest way to show that badly is three recolourings of the same circle —
 * which is also what `a11y-rtl` says never to ship. An avatar is the other
 * case and is deliberately not drawn here: it would put an image fixture in
 * every screenshot to demonstrate a prop that is already demonstrated.
 */
const ICONS = [Circle, Square, Triangle];

/**
 * The options for one cell.
 *
 * `long` is a long *list* and `overflow` is a long *value*; they fail in
 * different places — one scrolls, the other has to truncate — so the catalogue
 * keeps them apart rather than treating them as one.
 */
function cellOptions(kind: string, state: CatalogState, t: (key: string) => string): CellOption[] {
  const base: CellOption[] =
    kind === "dot"
      ? statusTones.map((tone) => ({
          value: tone,
          label: t(`tone-${tone}`),
          adornment: <SelectDot tone={tone} />,
        }))
      : options.map((option, index) => ({
          ...option,
          adornment:
            kind === "icon"
              ? React.createElement(cycle(ICONS, index), { className: "size-4" })
              : undefined,
        }));

  if (is(state, "long")) {
    return Array.from({ length: 40 }, (_, i) => ({
      ...cycle(base, i),
      value: `r${i}`,
      label: `Row ${i + 1}`,
    }));
  }
  if (is(state, "overflow")) {
    return base.map((option, index) =>
      index === 1 ? { ...option, label: t("long-option") } : option,
    );
  }
  return base;
}

export const selectCell: CatalogRenderer = ({ state, variant, t }) => {
  const kind = variant.option ?? "text";
  const list = cellOptions(kind, state, t);
  return (
    <FormField label={t("region")} {...asField(state, t)}>
      <Select defaultValue={is(state, "filled", "overflow") ? nth(list, 1).value : undefined}>
        {/* Narrowed deliberately, and only here. The `overflow` state passed
            for as long as it has existed against a 382px column that the
            sample label happened to fit inside — a state that cannot fail is
            not covering anything. At this width the label is comfortably
            longer than the control, which is the case the trigger has to
            survive. */}
        <SelectTrigger
          disabled={is(state, "disabled")}
          className={is(state, "overflow") ? "max-w-3xs" : undefined}
        >
          <SelectValue placeholder={t("choose")} />
        </SelectTrigger>
        <SelectContent>
          {list.map((option) => (
            <SelectItem key={option.value} value={option.value} adornment={option.adornment}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </FormField>
  );
};
