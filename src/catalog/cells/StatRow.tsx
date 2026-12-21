import { StatRow, type StatRowItem } from "@/components/ui/stat-row";

import { is, type CatalogRenderer } from "../cell-kit";

/**
 * `long` is the money figure that makes the whole row take the smaller size,
 * and `five` is the odd count whose last card must span the line on a phone.
 */
export const statRowCell: CatalogRenderer = ({ state, variant, t }) => {
  const money = is(state, "long") ? 98_765_432_100 : 1_234_500;
  const all: StatRowItem[] = [
    { id: "paid", label: t("stat-paid"), value: is(state, "zero") ? 0 : money, currency: "USD" },
    { id: "orders", label: t("stat-orders"), value: is(state, "zero") ? 0 : 184 },
    { id: "returns", label: t("stat-returns"), value: is(state, "zero") ? 0 : 12 },
    { id: "rate", label: t("stat-rate"), value: is(state, "zero") ? 0 : 0.043, percent: true },
    { id: "open", label: t("stat-open"), value: is(state, "zero") ? 0 : 7 },
  ];
  const count = is(state, "minimal") ? 1 : variant.count === "five" ? 5 : 4;
  return <StatRow items={all.slice(0, count)} loading={is(state, "loading")} />;
};
