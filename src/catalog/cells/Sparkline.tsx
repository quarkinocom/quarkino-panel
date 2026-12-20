import { Sparkline } from "@/components/ui/sparkline";
import { sampleTrend } from "@/catalog/fixtures";
import type { SeriesTone } from "@/lib/charts/palette";
import { is, type CatalogRenderer } from "../cell-kit";

/**
 * `zero` and `empty` are the pair this cell exists to keep apart.
 *
 * A series of twelve zeroes is a record that reported nothing happening, and
 * an empty series is a record that reported nothing at all. They draw
 * differently — a flat line on the middle rule against a stated absence — and
 * they read differently, because the reading carries the actual numbers.
 */
export const sparklineCell: CatalogRenderer = ({ state, variant, t }) => (
  <Sparkline
    label={t("trend-label")}
    tone={(variant.tone ?? "primary") as SeriesTone}
    points={is(state, "empty") ? [] : is(state, "zero") ? sampleTrend.map(() => 0) : sampleTrend}
  />
);
