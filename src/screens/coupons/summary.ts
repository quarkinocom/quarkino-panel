import {
  isSet,
  placeOf,
  rowsOf,
  typeOf,
  type RuleRow,
  type RulesModel,
  type RuleType,
  type Setting,
} from "./rules";
import type { RefersTo } from "./sources";

/** What the summary is said with. Every word comes from the screen's messages. */
export interface Saying {
  /** A key under `rules.summary`. */
  say: (key: string, values?: Record<string, string | number>) => string;
  /** "A, B and C" in the reader's language. */
  list: (items: readonly string[]) => string;
  /** Smallest units of the money an amount is in, in words to read. */
  money: (minor: number) => string;
  percent: (whole: number) => string;
  number: (value: number) => string;
  instant: (iso: string) => string;
  /** A rule type's name. */
  label: (type: RuleType) => string;
  /** A setting's name. */
  setting: (setting: Setting) => string;
  /** One of a setting's choices. */
  option: (setting: Setting, value: string) => string;
  /** The names of what a list holds, where every one of them is known. */
  names: (refersTo: RefersTo, ids: readonly string[]) => string[] | null;
}

const NOUN: Record<RefersTo, string> = {
  product: "products",
  collection: "collections",
  brand: "brands",
  customer_group: "groups",
  division: "regions",
  currency: "currency",
  user: "customers",
  country: "countries",
};

const idsOf = (value: unknown): string[] =>
  typeof value === "string" && value
    ? [value]
    : Array.isArray(value)
      ? value.filter((one): one is string => typeof one === "string")
      : [];

/** What a list names: the names where they are known, else how many. */
function picked(refersTo: RefersTo, value: unknown, saying: Saying): string {
  const ids = idsOf(value);
  const names = saying.names(refersTo, ids);
  return names && names.length === ids.length
    ? saying.list(names)
    : saying.say(`count.${NOUN[refersTo]}`, { count: ids.length });
}

const int = (value: unknown): number | null =>
  typeof value === "number" && Number.isInteger(value) ? value : null;
const text = (value: unknown): string | null =>
  typeof value === "string" && value.length > 0 ? value : null;

/** One setting's value, as words. */
export function valueText(setting: Setting, value: unknown, saying: Saying): string | null {
  if (!isSet(value)) return null;
  if (setting.refersTo) return picked(setting.refersTo, value, saying);
  switch (setting.kind) {
    case "number": {
      const n = int(value);
      if (n === null) return null;
      if (setting.unit === "minor") return saying.money(n);
      if (setting.unit === "percent") return saying.percent(n);
      return saying.number(n);
    }
    case "select":
      return typeof value === "string" ? saying.option(setting, value) : null;
    case "text":
      if (typeof value !== "string") return null;
      return setting.unit === "datetime" ? saying.instant(value) : value;
    case "list":
      return Array.isArray(value) ? saying.list(value.map(String)) : null;
    case "rows":
      return saying.say("count.rows", { count: rowsOf(value).length });
  }
}

/** A rule of any type: its name and what each of its settings holds. */
function plainly(type: RuleType, row: RuleRow, saying: Saying): string {
  const parts = type.settings
    .map((setting) => {
      const value = valueText(setting, row.config[setting.name], saying);
      return value === null
        ? null
        : saying.say("setting", { setting: saying.setting(setting), value });
    })
    .filter((part): part is string => part !== null);
  const label = saying.label(type);
  return parts.length > 0
    ? saying.say("plain", { rule: label, settings: saying.list(parts) })
    : label;
}

/** One rule, as a phrase of the summary. `null` for one that is not filled in yet. */
export function clauseOf(row: RuleRow, type: RuleType, saying: Saying): string | null {
  const { say } = saying;
  const config = row.config;
  // A required setting left empty: the row says nothing until it is filled in.
  if (type.settings.some((setting) => setting.required && !isSet(config[setting.name])))
    return null;
  const lists = (pairs: readonly [string, RefersTo, string][]) => {
    const parts = pairs
      .filter(([name]) => idsOf(config[name]).length > 0)
      .map(([name, refersTo, key]) => say(key, { names: picked(refersTo, config[name], saying) }));
    return parts.length > 0 ? saying.list(parts) : null;
  };
  switch (row.type) {
    case "MIN_TOTAL": {
      const cents = int(config.cents);
      return cents === null ? null : say("subtotal", { amount: saying.money(cents) });
    }
    case "MIN_ITEMS": {
      const count = int(config.count);
      return count === null ? null : say("items", { count });
    }
    case "WINDOW": {
      const startsAt = text(config.startsAt);
      const endsAt = text(config.endsAt);
      if (startsAt && endsAt)
        return say("dates-between", {
          start: saying.instant(startsAt),
          end: saying.instant(endsAt),
        });
      if (startsAt) return say("dates-from", { start: saying.instant(startsAt) });
      if (endsAt) return say("dates-until", { end: saying.instant(endsAt) });
      return null;
    }
    case "SCOPE":
      return lists([
        ["includeProducts", "product", "products-in"],
        ["excludeProducts", "product", "products-not-in"],
        ["includeCollections", "collection", "collections-in"],
        ["excludeCollections", "collection", "collections-not-in"],
        ["includeBrands", "brand", "brands-in"],
        ["excludeBrands", "brand", "brands-not-in"],
      ]);
    case "CUSTOMER_GROUP":
      return lists([
        ["in", "customer_group", "groups-in"],
        ["notIn", "customer_group", "groups-not-in"],
      ]);
    case "SHIP_TO_DIVISION":
      return lists([["divisionIds", "division", "regions-in"]]);
    case "COUNTRY":
      return lists([
        ["in", "country", "countries-in"],
        ["notIn", "country", "countries-not-in"],
      ]);
    case "CUSTOMER_ALLOWLIST":
      return lists([["userIds", "user", "customers-in"]]);
    case "CURRENCY":
      return lists([
        ["in", "currency", "currency-in"],
        ["currency", "currency", "currency-in"],
      ]);
    case "USAGE_LIMIT": {
      // Counted over every code of the promotion, or over this code alone.
      const over = config.scope === "rulebook" ? "-promotion" : "";
      const maxTotal = int(config.maxTotal);
      const maxPerCustomer = int(config.maxPerCustomer);
      const parts = [
        maxTotal === null ? null : say(`uses-total${over}`, { count: maxTotal }),
        maxPerCustomer === null ? null : say(`uses-customer${over}`, { count: maxPerCustomer }),
      ].filter((part): part is string => part !== null);
      return parts.length > 0 ? saying.list(parts) : null;
    }
    case "ONE_PER_CUSTOMER":
      return say("once");
    case "FIRST_ORDER":
    case "NEW_CUSTOMER":
      return say("first-order");
    case "VIP_ONLY": {
      const tag = text(config.tag);
      return tag ? say("vip-tag", { tag }) : say("vip");
    }
    case "AUDIENCE":
      return say("audience");
    case "PERCENTAGE": {
      const percent = int(config.percent);
      return percent === null ? null : say("percent", { percent: saying.percent(percent) });
    }
    case "FIXED": {
      const cents = int(config.cents);
      return cents === null ? null : say("fixed", { amount: saying.money(cents) });
    }
    case "CAP": {
      const cents = int(config.maxCents);
      return cents === null ? null : say("cap", { cap: saying.money(cents) });
    }
    case "FREE_SHIPPING":
      return say("free-shipping");
    case "BUY_X_GET_Y": {
      const buy = int(config.buy);
      const get = int(config.get);
      const percent = int(config.discountPercent);
      return buy === null || get === null || percent === null
        ? null
        : say("buy-get", { buy, get, percent: saying.percent(percent) });
    }
    case "TIERED": {
      const tiers = rowsOf(config.tiers)
        .map((tier) => {
          const from = int(tier.minCents);
          const percent = int(tier.percent);
          const cents = int(tier.cents);
          const off =
            percent !== null
              ? saying.percent(percent)
              : cents !== null
                ? saying.money(cents)
                : null;
          return from === null || off === null
            ? null
            : say("tier", { from: saying.money(from), off });
        })
        .filter((tier): tier is string => tier !== null);
      return tiers.length > 0 ? say("tiered", { tiers: saying.list(tiers) }) : null;
    }
    default:
      return plainly(type, row, saying);
  }
}

/** The whole code in one sentence. */
export function summaryOf(model: RulesModel, types: readonly RuleType[], saying: Saying): string {
  const clauses = { gate: [] as string[], effect: [] as string[] };
  let kept = 0;
  for (const row of model.rows) {
    const place = placeOf(row, types);
    if (place === "kept") {
      kept += 1;
      continue;
    }
    const type = typeOf(types, row.type);
    const clause = type ? clauseOf(row, type, saying) : null;
    if (clause !== null) clauses[place].push(clause);
  }
  const conditions = saying.list(clauses.gate);
  const effect =
    clauses.effect.length > 0
      ? saying.list(clauses.effect)
      : kept > 0
        ? saying.say("kept-effect")
        : null;
  const sentence =
    effect === null
      ? clauses.gate.length > 0
        ? saying.say("nothing-with", { conditions })
        : saying.say("nothing")
      : clauses.gate.length > 0
        ? saying.say("whole", { effect, conditions })
        : saying.say("everyone", { effect });
  return kept > 0 ? saying.say("with-kept", { sentence, count: kept }) : sentence;
}
