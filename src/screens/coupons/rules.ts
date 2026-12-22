/**
 * A coupon's rules as an operator edits them: conditions, a discount, and what
 * the form does not know.
 *
 * The contract leaves a rule's `config` open, and the server's registry is what
 * names the types and their settings (quarkino-core `services/coupon/rules`).
 * Every gate has to pass for a code to apply, so the conditions are a plain list
 * joined by "and": there is no "any of" to offer. The discounts are added
 * together, the smallest cap wins, and a percentage is of the items the
 * conditions leave in.
 *
 * A rule the form does not draw is kept as it came, and so is every setting of
 * a drawn rule that the form has no control for.
 */

/** One rule, as the server keeps it. */
export interface Rule {
  type: string;
  config?: Record<string, unknown>;
}

/** What a condition checks. Each is one rule of one type. */
export const WHATS = [
  "subtotal",
  "items",
  "dates",
  "products",
  "collections",
  "brands",
  "groups",
  "regions",
  "currency",
  "uses",
  "once",
  "first-order",
  "vip",
] as const;
export type What = (typeof WHATS)[number];

/** Whether a list condition takes the ones named or leaves them out. */
export type PickMode = "in" | "not-in";

/** The kinds of value a condition holds, which decide its control. */
export type ValueKind = "money" | "count" | "dates" | "pick" | "uses" | "none";

interface Shape {
  type: string;
  value: ValueKind;
  /** For a `pick`: the config keys for "is one of" and "is not one of". */
  keys?: { in: string; "not-in"?: string };
}

export const SHAPES: Readonly<Record<What, Shape>> = {
  subtotal: { type: "MIN_TOTAL", value: "money" },
  items: { type: "MIN_ITEMS", value: "count" },
  dates: { type: "WINDOW", value: "dates" },
  products: {
    type: "SCOPE",
    value: "pick",
    keys: { in: "includeProducts", "not-in": "excludeProducts" },
  },
  collections: {
    type: "SCOPE",
    value: "pick",
    keys: { in: "includeCollections", "not-in": "excludeCollections" },
  },
  brands: {
    type: "SCOPE",
    value: "pick",
    keys: { in: "includeBrands", "not-in": "excludeBrands" },
  },
  groups: { type: "CUSTOMER_GROUP", value: "pick", keys: { in: "in", "not-in": "notIn" } },
  regions: { type: "SHIP_TO_DIVISION", value: "pick", keys: { in: "divisionIds" } },
  currency: { type: "CURRENCY", value: "pick", keys: { in: "in" } },
  uses: { type: "USAGE_LIMIT", value: "uses" },
  once: { type: "ONE_PER_CUSTOMER", value: "none" },
  "first-order": { type: "FIRST_ORDER", value: "none" },
  vip: { type: "VIP_ONLY", value: "none" },
};

/** One row of the conditions. */
export interface Condition {
  /** For React, and for nothing the server sees. */
  id: string;
  what: What | "";
  pick: PickMode;
  /** Smallest units of the shop's currency, for `subtotal`. */
  amount: number | null;
  /** For `items`. */
  count: number | null;
  /** ISO instants, for `dates`. */
  startsAt: string | null;
  endsAt: string | null;
  /** For a `pick`. */
  ids: string[];
  /** For `uses`. */
  maxTotal: number | null;
  maxPerCustomer: number | null;
  /** The rule it was read from, whose other settings are kept. */
  origin?: Rule;
}

export type DiscountKind = "none" | "percent" | "fixed";

export interface Discount {
  kind: DiscountKind;
  percent: number | null;
  /** Smallest units, for `fixed`. */
  amount: number | null;
  /** The most the code takes off, in smallest units. `null` is no cap. */
  cap: number | null;
  freeShipping: boolean;
  /** The rules each part was read from. */
  origins: { discount?: Rule; cap?: Rule; freeShipping?: Rule };
}

/** Everything the field holds. */
export interface RulesModel {
  conditions: Condition[];
  discount: Discount;
  /** Rules the form does not draw, in the order they came. */
  kept: Rule[];
  /** Whether the operator changed anything: untouched rules are never sent. */
  dirty: boolean;
}

const configOf = (rule: Rule): Record<string, unknown> => rule.config ?? {};
const int = (value: unknown): number | null =>
  typeof value === "number" && Number.isInteger(value) ? value : null;
const text = (value: unknown): string | null =>
  typeof value === "string" && value.length > 0 ? value : null;
const strings = (value: unknown): string[] | null =>
  Array.isArray(value) && value.every((one) => typeof one === "string") ? [...value] : null;
const only = (config: Record<string, unknown>, allowed: readonly string[]) =>
  Object.keys(config).every((key) => allowed.includes(key));

let made = 0;
const nextId = () => `condition-${++made}`;

export function blankCondition(what: What | "" = ""): Condition {
  return {
    id: nextId(),
    what,
    pick: "in",
    amount: null,
    count: null,
    startsAt: null,
    endsAt: null,
    ids: [],
    maxTotal: null,
    maxPerCustomer: null,
  };
}

/** The condition a rule reads as, or `null` where the form cannot draw it. */
function conditionOf(rule: Rule): Condition | null {
  const config = configOf(rule);
  const row = (what: What, more: Partial<Condition>): Condition => ({
    ...blankCondition(what),
    ...more,
    origin: rule,
  });
  switch (rule.type) {
    case "MIN_TOTAL": {
      const cents = int(config.cents);
      return cents === null || !only(config, ["cents"]) ? null : row("subtotal", { amount: cents });
    }
    case "MIN_ITEMS": {
      const count = int(config.count);
      return count === null || !only(config, ["count"]) ? null : row("items", { count });
    }
    case "WINDOW": {
      if (!only(config, ["startsAt", "endsAt"])) return null;
      const startsAt = text(config.startsAt);
      const endsAt = text(config.endsAt);
      return startsAt || endsAt ? row("dates", { startsAt, endsAt }) : null;
    }
    case "SCOPE":
    case "CUSTOMER_GROUP":
    case "SHIP_TO_DIVISION": {
      // One list in one rule. A rule naming several keeps them together, and
      // they are read differently together than apart.
      const keys = Object.keys(config);
      if (keys.length !== 1) return null;
      const [key] = keys as [string];
      const ids = strings(config[key]);
      if (!ids || ids.length === 0) return null;
      for (const what of ["products", "collections", "brands", "groups", "regions"] as const) {
        const shape = SHAPES[what];
        if (shape.type !== rule.type) continue;
        if (shape.keys!.in === key) return row(what, { pick: "in", ids });
        if (shape.keys!["not-in"] === key) return row(what, { pick: "not-in", ids });
      }
      return null;
    }
    case "CURRENCY": {
      if (!only(config, ["currency", "in"])) return null;
      const ids = strings(config.in) ?? (text(config.currency) ? [config.currency as string] : []);
      return ids.length > 0 ? row("currency", { ids }) : null;
    }
    case "USAGE_LIMIT": {
      if (!only(config, ["maxTotal", "maxPerCustomer", "scope"])) return null;
      const maxTotal = int(config.maxTotal);
      const maxPerCustomer = int(config.maxPerCustomer);
      return maxTotal === null && maxPerCustomer === null
        ? null
        : row("uses", { maxTotal, maxPerCustomer });
    }
    case "ONE_PER_CUSTOMER":
      return Object.keys(config).length === 0 ? row("once", {}) : null;
    case "FIRST_ORDER":
    case "NEW_CUSTOMER":
      return Object.keys(config).length === 0 ? row("first-order", {}) : null;
    case "VIP_ONLY":
      // With a `tag` it is the customers who carry that tag, which the form does not draw.
      return Object.keys(config).length === 0 ? row("vip", {}) : null;
    default:
      return null;
  }
}

export function emptyDiscount(): Discount {
  return { kind: "none", percent: null, amount: null, cap: null, freeShipping: false, origins: {} };
}

/** The server's rules, as the field opens on them. */
export function readRules(rules: readonly Rule[] | undefined): RulesModel {
  const model: RulesModel = { conditions: [], discount: emptyDiscount(), kept: [], dirty: false };
  const { discount } = model;
  for (const rule of rules ?? []) {
    const config = configOf(rule);
    const condition = conditionOf(rule);
    if (condition) {
      model.conditions.push(condition);
      continue;
    }
    if (rule.type === "PERCENTAGE" && !discount.origins.discount && only(config, ["percent"])) {
      const percent = int(config.percent);
      if (percent !== null) {
        Object.assign(discount, { kind: "percent", percent });
        discount.origins.discount = rule;
        continue;
      }
    }
    if (rule.type === "FIXED" && !discount.origins.discount && only(config, ["cents"])) {
      const amount = int(config.cents);
      if (amount !== null) {
        Object.assign(discount, { kind: "fixed", amount });
        discount.origins.discount = rule;
        continue;
      }
    }
    if (rule.type === "CAP" && !discount.origins.cap && only(config, ["maxCents"])) {
      const cap = int(config.maxCents);
      if (cap !== null) {
        discount.cap = cap;
        discount.origins.cap = rule;
        continue;
      }
    }
    if (rule.type === "FREE_SHIPPING" && !discount.origins.freeShipping) {
      discount.freeShipping = true;
      discount.origins.freeShipping = rule;
      continue;
    }
    model.kept.push(rule);
  }
  return model;
}

/** The rule a condition is sent as. What the form does not draw stays as it came. */
function ruleOf(condition: Condition): Rule | null {
  if (!condition.what) return null;
  const shape = SHAPES[condition.what];
  const origin = condition.origin;
  const sameType =
    origin &&
    (origin.type === shape.type ||
      (shape.type === "FIRST_ORDER" && origin.type === "NEW_CUSTOMER"));
  const kept = sameType ? { ...configOf(origin) } : {};
  const type = sameType ? origin.type : shape.type;
  const set = (key: string, value: unknown) => {
    if (value === null || value === undefined) delete kept[key];
    else kept[key] = value;
  };
  switch (shape.value) {
    case "money":
      set("cents", condition.amount);
      break;
    case "count":
      set("count", condition.count);
      break;
    case "dates":
      set("startsAt", condition.startsAt);
      set("endsAt", condition.endsAt);
      break;
    case "uses":
      set("maxTotal", condition.maxTotal);
      set("maxPerCustomer", condition.maxPerCustomer);
      break;
    case "pick": {
      const keys = shape.keys!;
      for (const key of [keys.in, keys["not-in"]]) if (key) delete kept[key];
      if (condition.what === "currency") delete kept.currency;
      set(condition.pick === "not-in" && keys["not-in"] ? keys["not-in"] : keys.in, condition.ids);
      break;
    }
    case "none":
      break;
  }
  return Object.keys(kept).length > 0 ? { type, config: kept } : { type, config: {} };
}

/** The rules the field sends. */
export function writeRules(model: RulesModel): Rule[] {
  const out: Rule[] = [];
  for (const condition of model.conditions) {
    const rule = ruleOf(condition);
    if (rule) out.push(rule);
  }
  const { discount } = model;
  if (discount.kind === "percent") {
    out.push({ type: "PERCENTAGE", config: { percent: discount.percent } });
  } else if (discount.kind === "fixed") {
    out.push({ type: "FIXED", config: { cents: discount.amount } });
  }
  // Whatever the discount, a cap stands: it also caps a discount the form keeps.
  if (discount.cap !== null) {
    out.push({ type: "CAP", config: { maxCents: discount.cap } });
  }
  if (discount.freeShipping)
    out.push(discount.origins.freeShipping ?? { type: "FREE_SHIPPING", config: {} });
  return [...out, ...model.kept];
}

/* ---- Validation -------------------------------------------------------- */

/** What is wrong, as a key under the field's own words, by where it is. */
export interface Problem {
  /** A condition's id, or `discount` / `cap`. */
  at: string;
  key: string;
}

const whole = (value: number | null, least: number) =>
  value !== null && Number.isInteger(value) && value >= least;

export function problemsOf(model: RulesModel): Problem[] {
  const problems: Problem[] = [];
  // Rules nobody touched go back as they came, so they are not this form's to refuse.
  if (!model.dirty) return problems;
  for (const condition of model.conditions) {
    const at = condition.id;
    const say = (key: string) => problems.push({ at, key });
    if (!condition.what) {
      say("choose-what");
      continue;
    }
    switch (SHAPES[condition.what].value) {
      case "money":
        if (!whole(condition.amount, 0)) say("amount-needed");
        break;
      case "count":
        if (!whole(condition.count, 1)) say("count-needed");
        break;
      case "dates": {
        const { startsAt, endsAt } = condition;
        if (!startsAt && !endsAt) say("dates-needed");
        else if (startsAt && endsAt && Date.parse(endsAt) <= Date.parse(startsAt))
          say("dates-order");
        break;
      }
      case "pick":
        if (condition.ids.length === 0) say("pick-needed");
        break;
      case "uses": {
        const { maxTotal, maxPerCustomer } = condition;
        if (maxTotal === null && maxPerCustomer === null) say("uses-needed");
        else if (
          (maxTotal !== null && !whole(maxTotal, 1)) ||
          (maxPerCustomer !== null && !whole(maxPerCustomer, 1))
        )
          say("uses-whole");
        break;
      }
      case "none":
        break;
    }
  }
  const { discount } = model;
  if (discount.kind === "percent") {
    const { percent } = discount;
    if (percent === null || !Number.isInteger(percent) || percent < 1 || percent > 100)
      problems.push({ at: "discount", key: "percent-range" });
  }
  if (discount.kind === "fixed" && !whole(discount.amount, 1)) {
    problems.push({ at: "discount", key: "fixed-needed" });
  }
  if (discount.cap !== null && !whole(discount.cap, 1)) {
    problems.push({ at: "cap", key: "cap-positive" });
  }
  return problems;
}

/** A value of the field, as the form may hand it back. */
export function isRulesModel(value: unknown): value is RulesModel {
  return (
    typeof value === "object" &&
    value !== null &&
    Array.isArray((value as RulesModel).conditions) &&
    Array.isArray((value as RulesModel).kept) &&
    typeof (value as RulesModel).discount === "object"
  );
}

/** What the field holds, whatever it was given. */
export function modelOf(raw: unknown): RulesModel {
  if (isRulesModel(raw)) return raw;
  return readRules(Array.isArray(raw) ? (raw as Rule[]) : []);
}

/** Whether a usage limit counts every code of its promotion together. */
export const countsPromotion = (condition: Condition) =>
  condition.origin?.type === "USAGE_LIMIT" && condition.origin.config?.scope === "rulebook";
