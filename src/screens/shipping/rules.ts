import { formatList, formatNumber } from "@/lib/format";
import type { Reading } from "@/lib/pages/binding";

/**
 * The rules of a method, as the server reads them.
 *
 * The contract leaves a rule's `config` open; what each type takes is read from
 * the server's own rule files (`services/shipping/rules/gates.ts` and
 * `rates.ts`). A gate decides whether a method is offered, a price rule what it
 * costs. A module may add types this table does not have: those are kept
 * exactly as they came, and so is any key of a known type that is not listed.
 *
 * The form holds the rules as the server does, `{ type, config }`, and each
 * input reads and writes its own key of `config`, in the server's units. A rule
 * nobody touched is sent back exactly as it was read.
 */
export interface Rule {
  type: string;
  config?: Record<string, unknown>;
}

export type Bound = "upToMinor" | "upToGrams";

/** How an input reads its key. Amounts are in the smallest unit, weights in grams, sizes in mm. */
export type RuleInput =
  | { key: string; as: "money" | "weight" | "length" | "count" | "percent" | "divisor" }
  | { key: string; as: "countries" | "regions" | "collections" | "kinds" | "groups" | "carrier" }
  | { key: "tiers"; as: "tiers"; bound: Bound };

export interface RuleType {
  kind: "gate" | "price";
  inputs: readonly RuleInput[];
  /** Keys that must have a value. */
  required?: readonly string[];
  /** At least one of these must have a value. */
  oneOf?: readonly string[];
  /** A lower and an upper end, which must not cross. */
  range?: readonly [string, string];
  /** Its amounts may name their currency; absent, they are in the order's. */
  currency?: true;
}

const AMOUNT: RuleType = {
  kind: "price",
  inputs: [{ key: "amountMinor", as: "money" }],
  required: ["amountMinor"],
  currency: true,
};

export const RULE_TYPES: Readonly<Record<string, RuleType>> = {
  destination: {
    kind: "gate",
    inputs: [
      { key: "countries", as: "countries" },
      { key: "regions", as: "regions" },
    ],
    oneOf: ["countries", "regions"],
  },
  weight_range: {
    kind: "gate",
    inputs: [
      { key: "minGrams", as: "weight" },
      { key: "maxGrams", as: "weight" },
    ],
    oneOf: ["minGrams", "maxGrams"],
    range: ["minGrams", "maxGrams"],
  },
  dimension_limit: {
    kind: "gate",
    inputs: [{ key: "maxMm", as: "length" }],
    required: ["maxMm"],
  },
  order_value_range: {
    kind: "gate",
    inputs: [
      { key: "minMinor", as: "money" },
      { key: "maxMinor", as: "money" },
    ],
    oneOf: ["minMinor", "maxMinor"],
    range: ["minMinor", "maxMinor"],
  },
  item_count: {
    kind: "gate",
    inputs: [
      { key: "min", as: "count" },
      { key: "max", as: "count" },
    ],
    oneOf: ["min", "max"],
    range: ["min", "max"],
  },
  category_allow: {
    kind: "gate",
    inputs: [{ key: "collections", as: "collections" }],
    required: ["collections"],
  },
  category_deny: {
    kind: "gate",
    inputs: [{ key: "collections", as: "collections" }],
    required: ["collections"],
  },
  product_kind: { kind: "gate", inputs: [{ key: "kinds", as: "kinds" }], required: ["kinds"] },
  customer_group: {
    kind: "gate",
    inputs: [{ key: "groups", as: "groups" }],
    required: ["groups"],
  },
  flat: AMOUNT,
  tiered_by_price: {
    kind: "price",
    inputs: [{ key: "tiers", as: "tiers", bound: "upToMinor" }],
    currency: true,
  },
  tiered_by_weight: {
    kind: "price",
    inputs: [{ key: "tiers", as: "tiers", bound: "upToGrams" }],
    currency: true,
  },
  per_item: AMOUNT,
  per_kg: AMOUNT,
  free_over_threshold: {
    kind: "price",
    inputs: [{ key: "thresholdMinor", as: "money" }],
    required: ["thresholdMinor"],
  },
  handling_fee: AMOUNT,
  percent_of_subtotal: {
    kind: "price",
    inputs: [{ key: "basisPoints", as: "percent" }],
    required: ["basisPoints"],
  },
  provider_quote: {
    kind: "price",
    inputs: [{ key: "carrierKey", as: "carrier" }],
    required: ["carrierKey"],
  },
  volumetric_weight: {
    kind: "price",
    inputs: [
      { key: "amountMinorPerKg", as: "money" },
      { key: "divisor", as: "divisor" },
    ],
    required: ["amountMinorPerKg", "divisor"],
    currency: true,
  },
  fragile_surcharge: AMOUNT,
};

/** What a new rule of a type starts with. A divisor has a usual value; nothing else does. */
export const newRule = (type: string): Rule =>
  type === "volumetric_weight" ? { type, config: { divisor: 5000 } } : { type, config: {} };

/** `null` for a type a module added. */
export const kindOfRule = (type: string): "gate" | "price" | null =>
  Object.hasOwn(RULE_TYPES, type) ? RULE_TYPES[type]!.kind : null;

/** The product kinds the server comes with. A module may add others. */
export const PRODUCT_KINDS = ["PHYSICAL", "DIGITAL", "SERVICE"] as const;

/** The rules a form holds, read defensively: anything without a type is not a rule. */
export const asRules = (value: unknown): Rule[] =>
  Array.isArray(value)
    ? value.filter(
        (one): one is Rule =>
          Boolean(one) && typeof one === "object" && typeof (one as Rule).type === "string",
      )
    : [];

/* ---- Reading a config ---------------------------------------------------- */

export const integer = (value: unknown): number | null =>
  typeof value === "number" && Number.isFinite(value) ? value : null;
export const strings = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((one): one is string => typeof one === "string") : [];
const filled = (value: unknown) =>
  Array.isArray(value)
    ? value.length > 0
    : typeof value === "string"
      ? value.trim() !== ""
      : integer(value) !== null;

/** A list of rows, each an object; anything else in it reads as an empty one. */
export const rowsOf = (value: unknown): Record<string, unknown>[] =>
  (Array.isArray(value) ? (value as unknown[]) : []).map((row) =>
    row && typeof row === "object" ? (row as Record<string, unknown>) : {},
  );

export interface Tier {
  bound: number | null;
  amountMinor: number | null;
}

/** The bands of a tiered rule, each by its upper end. */
export const tiersOf = (config: Record<string, unknown> | undefined, bound: Bound): Tier[] =>
  rowsOf(config?.tiers).map((row) => {
    const one = (row && typeof row === "object" ? row : {}) as Record<string, unknown>;
    return { bound: integer(one[bound]), amountMinor: integer(one.amountMinor) };
  });

/** The currency a rule's amounts are in: its own where it names one, else the shop's. */
export function currencyOf(rule: Rule, shop: string | null): string | null {
  const own = rule.config?.currency;
  if (typeof own === "string" && own) return own;
  const tier = rowsOf(rule.config?.tiers).find(({ currency }) => typeof currency === "string");
  return (tier?.currency as string | undefined) ?? shop;
}

/* ---- What is wrong with one ---------------------------------------------- */

export interface Problem {
  key: string;
  values?: Record<string, string | number>;
}

/** What keeps the server from taking a rule, in the order it would say it. */
export function problemsOf(rule: Rule): Problem[] {
  const type = RULE_TYPES[rule.type];
  if (!type) return [];
  const config = rule.config ?? {};
  const problems: Problem[] = [];
  for (const key of type.required ?? []) {
    if (!filled(config[key])) problems.push({ key: "problem.required", values: { key } });
  }
  if (type.oneOf && !type.oneOf.some((key) => filled(config[key]))) {
    problems.push({ key: "problem.one-of" });
  }
  if (type.range) {
    const [low, high] = type.range.map((key) => integer(config[key]));
    if (low != null && high != null && low > high) problems.push({ key: "problem.range" });
  }
  if (rule.type === "volumetric_weight") {
    const divisor = integer(config.divisor);
    if (divisor !== null && divisor < 1) problems.push({ key: "problem.divisor" });
  }
  const tiered = type.inputs.find((input) => input.as === "tiers");
  if (tiered && tiered.as === "tiers") {
    const tiers = tiersOf(config, tiered.bound);
    if (tiers.length === 0) problems.push({ key: "problem.no-tiers" });
    if (tiers.some(({ amountMinor }) => amountMinor === null)) {
      problems.push({ key: "problem.tier-fee" });
    }
    // The first band whose upper end covers the basket wins, so an open band
    // before the last hides the rest, and the ends must climb.
    if (tiers.slice(0, -1).some(({ bound }) => bound === null)) {
      problems.push({ key: "problem.open-tier" });
    }
    const bounds = tiers.flatMap(({ bound }) => (bound === null ? [] : [bound]));
    if (bounds.some((bound, at) => at > 0 && bound <= bounds[at - 1]!)) {
      problems.push({ key: "problem.tier-order" });
    }
  }
  return problems;
}

/** Whether every rule the form knows is one the server would take. */
export const rulesAreValid = (rules: readonly Rule[]) =>
  rules.every((rule) => problemsOf(rule).length === 0);

/* ---- What one does, in a line -------------------------------------------- */

/** Names for what a rule holds by code. A code nothing names stays a code. */
export interface RuleNames {
  country?(code: string): string;
  region?(code: string): string;
  group?(key: string): string;
  carrier?(key: string): string;
}

export interface Summing {
  reading: Reading;
  /** The shop's own currency, once it is read. */
  shop: string | null;
  names?: RuleNames;
}

const KIND_WORD: Record<string, string> = {
  PHYSICAL: "product-kind.PHYSICAL",
  DIGITAL: "product-kind.DIGITAL",
  SERVICE: "product-kind.SERVICE",
};

/** One line that says what a rule does, or what it still needs. */
export function summaryOf(rule: Rule, { reading, shop, names = {} }: Summing): string {
  const { words, locale } = reading;
  const type = RULE_TYPES[rule.type];
  if (!type) return words("sum.module");
  const problems = problemsOf(rule);
  if (problems.length > 0) return words("sum.unfinished");
  const config = rule.config ?? {};
  const currency = currencyOf(rule, shop);
  const money = (minor: number) =>
    currency ? reading.money(minor, currency) : formatNumber(minor, { locale });
  const weight = (grams: number) => words("weight", { kg: grams / 1000 });
  const list = (items: string[]) => formatList(items, { locale });
  const either = (items: string[]) => formatList(items, { locale, type: "disjunction" });
  /** A whole sentence for each shape of a range: both ends, the lower, or the upper alone. */
  const range = (
    sentence: string,
    low: unknown,
    high: unknown,
    say: (n: number) => string | number,
  ) => {
    const [from, to] = [integer(low), integer(high)];
    if (from !== null && to !== null)
      return words(`${sentence}-between`, { from: say(from), to: say(to) });
    if (from !== null) return words(`${sentence}-from`, { from: say(from) });
    return words(`${sentence}-to`, { to: say(to ?? 0) });
  };
  const kg = (grams: number) => grams / 1000;
  const amount = money(integer(config.amountMinor) ?? 0);
  const name = (of: keyof RuleNames, code: string) => names[of]?.(code) ?? code;

  switch (rule.type) {
    case "destination":
      return words("sum.destination", {
        places: either([
          ...strings(config.countries).map((code) => name("country", code)),
          ...strings(config.regions).map((code) => name("region", code)),
        ]),
      });
    case "weight_range":
      return range("sum.weight", config.minGrams, config.maxGrams, kg);
    case "dimension_limit":
      return words("sum.dimension_limit", { cm: integer(config.maxMm)! / 10 });
    case "order_value_range":
      return range("sum.value", config.minMinor, config.maxMinor, money);
    case "item_count":
      return range("sum.items", config.min, config.max, (n) => n);
    case "category_allow":
    case "category_deny":
      return words(`sum.${rule.type}`, { count: strings(config.collections).length });
    case "product_kind":
      return words("sum.product_kind", {
        kinds: either(
          strings(config.kinds).map((kind) => {
            const word = KIND_WORD[kind];
            return word ? words(word) : kind;
          }),
        ),
      });
    case "customer_group":
      return words("sum.customer_group", {
        groups: either(strings(config.groups).map((key) => name("group", key))),
      });
    case "tiered_by_price":
    case "tiered_by_weight": {
      const by = rule.type === "tiered_by_price" ? money : weight;
      const bands = tiersOf(config, rule.type === "tiered_by_price" ? "upToMinor" : "upToGrams");
      return words(`sum.${rule.type}`, {
        tiers: bands
          .map(({ bound, amountMinor }) =>
            bound === null
              ? words("tier-open", { fee: money(amountMinor ?? 0) })
              : words("tier-up-to", { bound: by(bound), fee: money(amountMinor ?? 0) }),
          )
          .join(words("tier-separator")),
      });
    }
    case "free_over_threshold":
      return words("sum.free_over_threshold", { amount: money(integer(config.thresholdMinor)!) });
    case "percent_of_subtotal":
      return words("sum.percent_of_subtotal", {
        percent: formatNumber(integer(config.basisPoints)! / 10_000, {
          locale,
          style: "percent",
          maximumFractionDigits: 2,
        }),
      });
    case "provider_quote":
      return words("sum.provider_quote", { carrier: name("carrier", String(config.carrierKey)) });
    case "volumetric_weight":
      return words("sum.volumetric_weight", {
        amount: money(integer(config.amountMinorPerKg)!),
        divisor: integer(config.divisor)!,
      });
    default:
      return words(`sum.${rule.type}`, { amount });
  }
}

/** Every rule type, conditions first, in the order the server lists them. */
export const typesOf = (kind: "gate" | "price") =>
  Object.entries(RULE_TYPES).flatMap(([type, one]) => (one.kind === kind ? [type] : []));
