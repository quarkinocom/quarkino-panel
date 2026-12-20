import { NumberValue } from "@/components/ui/number-value";
import { is, type CatalogRenderer } from "../cell-kit";

export const numberValueCell: CatalogRenderer = ({ variant, state }) => {
  const kind = variant.kind ?? "plain";
  const compact = variant.compact ?? "auto";
  // `long` is the state this component exists for: the figure that does not
  // fit its box unless something shortens it.
  const value = is(state, "long") ? 1_284_500_000 : kind === "percent" ? 0.1101 : 20_000;

  return (
    <NumberValue
      value={value}
      currency={kind === "currency" ? "USD" : undefined}
      unit={kind === "unit" ? "toman" : undefined}
      percent={kind === "percent"}
      compact={compact === "auto" ? undefined : compact === "always"}
      className="text-theme-sm text-foreground"
    />
  );
};
