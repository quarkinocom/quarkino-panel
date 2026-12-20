import { InlineRefresh } from "@/components/ui/inline-refresh";
import { is, type CatalogRenderer } from "../cell-kit";
import { NumberValue } from "@/components/ui/number-value";

export const inlineRefreshCell: CatalogRenderer = ({ state }) => (
  <InlineRefresh refreshing={is(state, "loading")}>
    <span className="text-title-sm text-foreground font-semibold tabular-nums">
      <NumberValue value={1284} compact={false} />
    </span>
  </InlineRefresh>
);
