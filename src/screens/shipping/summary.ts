import { formatList, formatNumber } from "@/lib/format";
import type { Reading } from "@/lib/pages/binding";

import {
  controlOf,
  currencyOf,
  fieldsOf,
  filled,
  integer,
  problemsOf,
  rowsOf,
  strings,
  typeOf,
  type Rule,
  type RuleField,
  type RuleType,
  type TopField,
} from "./rules";

/**
 * What a rule does, in a line, and the names it is said with. Read where the
 * rules are shown, never where they are only checked.
 */

/* ---- What one does, in a line -------------------------------------------- */

/** Names for what a rule holds by code. A code nothing names stays a code. */
export interface RuleNames {
  country?(code: string): string;
  region?(code: string): string;
  group?(key: string): string;
  carrier?(key: string): string;
  kind?(value: string): string;
}

/**
 * A rule's words. The panel has its own for the types the core ships; a type a
 * module adds is called what the server calls it, in the reader's language.
 */
export interface RuleWords {
  /** Whether the screen has words of its own under this key. */
  has(key: string): boolean;
}

/** A type's name: the panel's own where it has one, else the server's. */
export function typeName(
  type: RuleType | undefined,
  code: string,
  reading: Reading,
  words: RuleWords,
) {
  if (words.has(`rule.${code}`)) return reading.words(`rule.${code}`);
  return type?.label || code;
}

/** A field's name: the panel's own where it has one, else the server's. */
export function fieldName(
  code: string,
  field: RuleField,
  path: string,
  reading: Reading,
  words: RuleWords,
) {
  const key = `label.${code}.${path}`;
  return words.has(key) ? reading.words(key) : field.label || field.key;
}

export interface Summing {
  reading: Reading;
  /** The types the server describes. */
  types: readonly RuleType[];
  /** The shop's own currency, once it is read. */
  shop: string | null;
  names?: RuleNames;
  words: RuleWords;
  /** The types could not be read, so a rule's own is not known to be a module's. */
  unread?: boolean;
}

/** One line that says what a rule does, or what it still needs. */
export function summaryOf(rule: Rule, summing: Summing): string {
  const { reading, shop, names = {}, words: has } = summing;
  const { words, locale } = reading;
  const type = typeOf(summing.types, rule.type);
  const fields = fieldsOf(type);
  if (!type && summing.unread) return words("sum.unread");
  if (!type || !fields) return words("sum.module");
  if (problemsOf(rule, type).length > 0) return words("sum.unfinished");
  const config = rule.config ?? {};
  const currency = currencyOf(rule, shop);
  const money = (minor: number) =>
    currency ? reading.money(minor, currency) : formatNumber(minor, { locale });
  const weight = (grams: number) => words("weight", { kg: grams / 1000 });
  const either = (items: string[]) => formatList(items, { locale, type: "disjunction" });
  const name = (of: keyof RuleNames, code: string) => names[of]?.(code) ?? code;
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
  const own = (key: string) => has.has(key);

  // The core's types, in the panel's own sentences.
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
        kinds: either(strings(config.kinds).map((kind) => names.kind?.(kind) ?? kind)),
      });
    case "customer_group":
      return words("sum.customer_group", {
        groups: either(strings(config.groups).map((key) => name("group", key))),
      });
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
  }
  if (rule.type === "tiered_by_price" || rule.type === "tiered_by_weight") {
    const by = rule.type === "tiered_by_price" ? money : weight;
    const bound = rule.type === "tiered_by_price" ? "upToMinor" : "upToGrams";
    return words(`sum.${rule.type}`, {
      tiers: rowsOf(config.tiers)
        .map((row) => {
          const end = integer(row[bound]);
          const fee = money(integer(row.amountMinor) ?? 0);
          return end === null
            ? words("tier-open", { fee })
            : words("tier-up-to", { bound: by(end), fee });
        })
        .join(words("tier-separator")),
    });
  }
  // A fee of one amount, which most of the core's rates are.
  if (own(`sum.${rule.type}`) && integer(config.amountMinor) !== null) {
    return words(`sum.${rule.type}`, { amount: money(integer(config.amountMinor)!) });
  }
  return plainly(rule, type, fields, summing, money);
}

/** A rule of any type: its name and what each of its settings holds. */
function plainly(
  rule: Rule,
  type: RuleType,
  fields: readonly TopField[],
  { reading, names = {}, words: has }: Summing,
  money: (minor: number) => string,
): string {
  const { words, locale } = reading;
  const config = rule.config ?? {};
  const number = (n: number) => formatNumber(n, { locale });
  const valueText = (field: RuleField, value: unknown): string | null => {
    if (!filled(value)) return null;
    const n = integer(value);
    const list = strings(value);
    switch (controlOf(field)) {
      case "money":
        return n === null ? null : money(n);
      case "weight":
        return n === null ? null : words("weight", { kg: n / 1000 });
      case "length":
        return n === null ? null : words("length", { cm: n / 10 });
      case "percent":
        return n === null
          ? null
          : formatNumber(n / 10_000, { locale, style: "percent", maximumFractionDigits: 2 });
      case "count":
      case "integer":
        return n === null ? null : number(n);
      case "yes-no":
        return words(value === true ? "setting-yes" : "setting-no");
      case "currency":
        return null;
      case "countries":
        return formatList(
          list.map((code) => names.country?.(code) ?? code),
          { locale },
        );
      case "regions":
        return formatList(
          list.map((code) => names.region?.(code) ?? code),
          { locale },
        );
      case "groups":
        return formatList(
          list.map((code) => names.group?.(code) ?? code),
          { locale },
        );
      case "kinds":
        return formatList(
          list.map((code) => names.kind?.(code) ?? code),
          { locale },
        );
      case "carrier":
        return typeof value === "string" ? (names.carrier?.(value) ?? value) : null;
      case "entries":
      case "tags":
        return formatList(list, { locale });
      case "rows":
        return words("sum.rows", { count: rowsOf(value).length });
      case "choice":
      case "text":
        return typeof value === "string" ? value : null;
    }
  };
  const parts = fields.flatMap((field) => {
    const value = valueText(field, config[field.key]);
    return value === null
      ? []
      : [
          words("sum.setting", {
            setting: fieldName(rule.type, field, field.key, reading, has),
            value,
          }),
        ];
  });
  const label = typeName(type, rule.type, reading, has);
  return parts.length > 0
    ? words("sum.plain", { rule: label, settings: formatList(parts, { locale }) })
    : label;
}
