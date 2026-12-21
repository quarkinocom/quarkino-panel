import type { Method } from "./shipping";

export type Rule = NonNullable<Method["rules"]>[number];

/**
 * The rule types the server comes with, and the settings each takes. The contract
 * leaves both open. A gate decides whether a method is offered, a price rule what
 * it costs. A module may add types this list does not have.
 */
const AMOUNT = ["amountMinor", "currency"];

export const GATES: Readonly<Record<string, readonly string[]>> = {
  destination: ["countries", "regions"],
  weight_range: ["minGrams", "maxGrams"],
  dimension_limit: ["maxMm"],
  order_value_range: ["minMinor", "maxMinor"],
  item_count: ["min", "max"],
  category_allow: ["collections"],
  category_deny: ["collections"],
  product_kind: ["kinds"],
  customer_group: ["groups"],
};

export const PRICES: Readonly<Record<string, readonly string[]>> = {
  flat: AMOUNT,
  tiered_by_price: ["tiers[].upToMinor", "tiers[].amountMinor", "tiers[].currency"],
  tiered_by_weight: ["tiers[].upToGrams", "tiers[].amountMinor", "tiers[].currency"],
  per_item: AMOUNT,
  per_kg: AMOUNT,
  free_over_threshold: ["thresholdMinor"],
  handling_fee: AMOUNT,
  percent_of_subtotal: ["basisPoints"],
  provider_quote: ["carrierKey"],
  volumetric_weight: ["amountMinorPerKg", "divisor", "currency"],
  fragile_surcharge: AMOUNT,
};

/** `null` for a type a module added. */
export const kindOfRule = (type: string): "gate" | "price" | null =>
  Object.hasOwn(GATES, type) ? "gate" : Object.hasOwn(PRICES, type) ? "price" : null;
