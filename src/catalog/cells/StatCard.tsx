import { StatCard } from "@/components/ui/stat-card";
import { is, type CatalogRenderer } from "../cell-kit";

/**
 * Three kinds of figure, because each has its own way to be wrong: a count
 * that grows, money in minor units, and a fraction drawn as a percentage.
 */
export const statCardCell: CatalogRenderer = ({ state, variant, t }) => {
  const format = variant.format ?? "count";
  const zero = is(state, "zero");
  const empty = is(state, "empty");
  const long = is(state, "long");

  const common = {
    loading: is(state, "loading"),
    caption: long ? t("stat-caption") : undefined,
    className: "w-full",
  };

  if (format === "money") {
    return (
      <StatCard
        {...common}
        label={long ? t("stat-long-label") : t("stat-balance")}
        // Minor units: 1,234,567 cents is $12,345.67.
        value={empty ? null : zero ? 0 : 1_234_567}
        currency="USD"
        delta={zero || empty ? undefined : -12_000}
        deltaLabel={t("stat-delta")}
      />
    );
  }
  if (format === "percent") {
    return (
      <StatCard
        {...common}
        label={long ? t("stat-long-label") : t("stat-error-rate")}
        value={empty ? null : zero ? 0 : 0.034}
        percent
      />
    );
  }
  return (
    <StatCard
      {...common}
      label={long ? t("stat-long-label") : t("requests")}
      value={empty ? null : zero ? 0 : 18_420}
      delta={zero || empty ? undefined : 1_204}
      deltaLabel={t("stat-delta")}
    />
  );
};
