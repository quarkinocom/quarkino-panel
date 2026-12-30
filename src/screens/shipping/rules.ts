import { formatList, formatNumber, majorToMinorUnits, minorToMajorUnits } from "@/lib/format";
import type { Answer } from "@/lib/api/shapes";
import type { Reading } from "@/lib/pages/binding";

/**
 * The rules of a method, as the server reads them.
 *
 * Which rule types there are, whether each is a gate or a rate, and which keys
 * of its `config` it reads, is the server's to say (`GET
 * /admin/shipping/descriptors`, `ruleTypes`): a module's types come with their
 * own fields. A gate decides whether a method is offered, a rate what it costs.
 * A type the server does not describe, or describes with no fields, is kept
 * exactly as it came, and so is any key of a described type it does not list.
 *
 * The form holds the rules as the server does, `{ type, config }`, and each
 * input reads and writes its own key of `config`, in the server's units. A rule
 * nobody touched is sent back exactly as it was read.
 */
export interface Rule {
  type: string;
  config?: Record<string, unknown>;
  /** What is typed for a rule that declares no fields, while it is not an object yet. Never sent. */
  raw?: string;
}

type Descriptors = Answer<"getShippingDescriptors">;
/** One rule type, as the server describes it. */
export type RuleType = Descriptors["ruleTypes"][number];
type TopField = NonNullable<RuleType["fields"]>[number];
type RowField = NonNullable<TopField["fields"]>[number];
/** One key of a rule's config, or of one row of a list it holds. */
export type RuleField = TopField | RowField;

/** The type a rule names, where the server describes it. */
export const typeOf = (types: readonly RuleType[], type: string) =>
  types.find((one) => one.type === type);

/** The fields a form draws for a type: `null` where it describes none, so the rule is kept. */
export const fieldsOf = (type: RuleType | undefined): readonly TopField[] | null =>
  type?.fields && type.fields.length > 0 ? type.fields : null;

/** The fields of each row of a `list`. */
export const rowFieldsOf = (field: RuleField): readonly RowField[] =>
  "fields" in field && Array.isArray(field.fields) ? field.fields : [];

/**
 * The types an operator may add on one side, in the order the server lists them.
 * One that asks a carrier for its price is of no use while none can answer:
 * `quotes` says whether the instance has a connection that is not worked by hand.
 */
export const offeredTypes = (types: readonly RuleType[], kind: RuleType["kind"], quotes = true) =>
  types.filter(
    (one) =>
      one.kind === kind &&
      (quotes || !fieldsOf(one)?.some((field) => controlOf(field) === "carrier")),
  );

/** What is typed for a rule's settings, as an object: `null` where it is not one. */
export function configFrom(typed: string): Record<string, unknown> | null {
  try {
    const value: unknown = JSON.parse(typed);
    return value && typeof value === "object" && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

/** The rules a form holds, read defensively: anything without a type is not a rule. */
export const asRules = (value: unknown): Rule[] =>
  Array.isArray(value)
    ? value.filter(
        (one): one is Rule =>
          Boolean(one) && typeof one === "object" && typeof (one as Rule).type === "string",
      )
    : [];

/**
 * What the rules field holds: the rules, and the types they were edited with,
 * so a rule the operator changed can be checked where the types are not read.
 */
export interface RuleList {
  rules: Rule[];
  types?: readonly RuleType[];
}

/** The rules, whatever shape the form hands them back in. */
export const rulesOf = (value: unknown): Rule[] =>
  Array.isArray(value)
    ? asRules(value)
    : value && typeof value === "object"
      ? asRules((value as RuleList).rules)
      : [];

/** The field's value, whatever it was given. */
export const ruleListOf = (value: unknown): RuleList =>
  value && typeof value === "object" && !Array.isArray(value)
    ? { rules: rulesOf(value), types: (value as RuleList).types }
    : { rules: rulesOf(value) };

/* ---- How a field is drawn ----------------------------------------------- */

/**
 * The control a field takes. Most follow from its `type`, `unit` and `list`.
 *
 * The descriptor names no list for a few keys the core's rules share, so those
 * are picked by their key: a module's rule with a `countries` key gets the same
 * picker. A `currency` beside an amount is the currency the rule's amounts are
 * written in; it is not typed but set to the shop's when an amount is.
 */
export type Control =
  | "money"
  | "weight"
  | "length"
  | "percent"
  | "count"
  | "integer"
  | "currency"
  | "countries"
  | "regions"
  | "groups"
  | "carrier"
  | "kinds"
  | "entries"
  | "tags"
  | "choice"
  | "text"
  | "yes-no"
  | "rows";

const BY_KEY: Readonly<Record<string, Control>> = {
  countries: "countries",
  regions: "regions",
  groups: "groups",
  carrierKey: "carrier",
};

export function controlOf(field: RuleField): Control {
  switch (field.type) {
    case "integer":
      switch (field.unit) {
        case "minor":
        case "minor_per_kg":
          return "money";
        case "grams":
          return "weight";
        case "mm":
          return "length";
        case "basis_points":
          return "percent";
        case "items":
          return "count";
        default:
          return "integer";
      }
    case "boolean":
      return "yes-no";
    case "list":
      return "rows";
    case "string_list":
      if (field.list === "productKinds") return "kinds";
      if (field.list === "entries") return "entries";
      return BY_KEY[field.key] && BY_KEY[field.key] !== "carrier" ? BY_KEY[field.key]! : "tags";
    case "string":
      if (field.options && field.options.length > 0) return "choice";
      // `currency`, and `upToCurrency` for the end of a band.
      if (/^currency$|Currency$/.test(field.key)) return "currency";
      return BY_KEY[field.key] === "carrier" ? "carrier" : "text";
  }
}

/** Whether the fields name the currency their amounts are written in. */
export const namesCurrency = (fields: readonly RuleField[]) =>
  fields.some((field) => controlOf(field) === "currency");

/** The currency one amount is written in: the one its own key names, or `otherwise`. */
export function currencyIn(
  { currencyKey }: RuleField,
  holder: Record<string, unknown>,
  otherwise: string | null,
): string | null {
  const own = currencyKey ? holder[currencyKey] : undefined;
  return typeof own === "string" && own ? own : otherwise;
}

/** The keys that name a currency, each set to the same one. */
export const currencyKeysOf = (fields: readonly RuleField[]) =>
  fields.filter((field) => controlOf(field) === "currency").map(({ key }) => key);

/** Whether the rule has an amount that may name its currency, in itself or in its rows. */
export const takesCurrency = (fields: readonly RuleField[]): boolean =>
  fields.some((field) => namesCurrency(rowFieldsOf(field))) || namesCurrency(fields);

/**
 * The rule with its amounts in another currency. What was typed stays what it
 * reads as: 12 of the one becomes 12 of the other, and not its worth.
 */
export function inCurrency(
  rule: Rule,
  fields: readonly RuleField[],
  from: string | null,
  to: string,
): Rule {
  const moved = (own: readonly RuleField[], config: Record<string, unknown>) => {
    const next = { ...config };
    for (const field of own) {
      const value = integer(next[field.key]);
      const written = currencyIn(field, config, from);
      if (written && value !== null && controlOf(field) === "money")
        next[field.key] = majorToMinorUnits(minorToMajorUnits(value, written), to);
    }
    // An end left open has no currency of its own to name.
    for (const key of currencyKeysOf(own)) {
      const amounts = own.filter((field) => field.currencyKey === key);
      if (amounts.length === 0 || amounts.some((field) => integer(next[field.key]) !== null))
        next[key] = to;
    }
    return next;
  };
  const config = moved(fields, rule.config ?? {});
  for (const field of fields) {
    const inner = rowFieldsOf(field);
    if (inner.length > 0 && Array.isArray(config[field.key]))
      config[field.key] = rowsOf(config[field.key]).map((row) => moved(inner, row));
  }
  return { ...rule, config };
}

/**
 * The upper end of each band of a `list`: a bound that is not required, beside
 * a fee that is. The first band whose end covers the basket wins.
 */
export const boundOf = (field: RuleField): RowField | undefined =>
  rowFieldsOf(field).find((one) => one.key.startsWith("upTo") && !one.required);

/** The fields that make a range: `minX` with its `maxX`, or `min` with `max`. */
export function rangesOf(fields: readonly RuleField[]): [RuleField, RuleField][] {
  return fields.flatMap((low): [RuleField, RuleField][] => {
    const rest = /^min(.*)$/.exec(low.key)?.[1];
    if (rest === undefined) return [];
    const high = fields.find((one) => one.key === `max${rest}` && one.unit === low.unit);
    return high ? [[low, high]] : [];
  });
}

/* ---- Reading a config ---------------------------------------------------- */

export const integer = (value: unknown): number | null =>
  typeof value === "number" && Number.isFinite(value) ? value : null;
export const strings = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((one): one is string => typeof one === "string") : [];
export const filled = (value: unknown) =>
  Array.isArray(value)
    ? value.length > 0
    : typeof value === "string"
      ? value.trim() !== ""
      : typeof value === "boolean" || integer(value) !== null;

/** A list of rows, each an object; anything else in it reads as an empty one. */
export const rowsOf = (value: unknown): Record<string, unknown>[] =>
  (Array.isArray(value) ? (value as unknown[]) : []).map((row) =>
    row && typeof row === "object" ? (row as Record<string, unknown>) : {},
  );

/** The currency a rule's amounts are in: its own where it names one, else the shop's. */
export function currencyOf(rule: Rule, shop: string | null): string | null {
  const own = rule.config?.currency;
  if (typeof own === "string" && own) return own;
  const row = Object.values(rule.config ?? {})
    .flatMap(rowsOf)
    .find(({ currency }) => typeof currency === "string" && currency);
  return (row?.currency as string | undefined) ?? shop;
}

/** Whether an amount is written in the rule yet, in itself or in a row. */
export const hasAmount = (rule: Rule, fields: readonly RuleField[]): boolean => {
  const within = (own: readonly RuleField[], config: Record<string, unknown>) =>
    own.some((field) => controlOf(field) === "money" && integer(config[field.key]) !== null);
  const config = rule.config ?? {};
  return (
    within(fields, config) ||
    fields.some((field) => rowsOf(config[field.key]).some((row) => within(rowFieldsOf(field), row)))
  );
};

/* ---- What is wrong with one ---------------------------------------------- */

export interface Problem {
  key: string;
  values?: Record<string, string | number>;
  /** The field it is about, for its name. */
  field?: RuleField;
}

function boundsProblem(field: RuleField, value: unknown): Problem | null {
  const n = integer(value);
  if (n === null) return null;
  if (field.minimum != null && n < field.minimum)
    return { key: "problem.at-least", values: { min: field.minimum }, field };
  if (field.maximum != null && n > field.maximum)
    return { key: "problem.at-most", values: { max: field.maximum }, field };
  return null;
}

/** What keeps the server from taking a rule, in the order it would say it. */
export function problemsOf(rule: Rule, type: RuleType | undefined): Problem[] {
  if (rule.raw !== undefined) return [{ key: "problem.raw" }];
  const fields = fieldsOf(type);
  if (!type || !fields) return [];
  const config = rule.config ?? {};
  const problems: Problem[] = [];
  for (const field of fields) {
    const value = config[field.key];
    if (controlOf(field) === "rows") {
      const rows = rowsOf(value);
      const bound = boundOf(field);
      if (rows.length === 0) {
        if (field.required) problems.push({ key: bound ? "problem.no-tiers" : "problem.no-rows" });
        continue;
      }
      const inner = rowFieldsOf(field);
      const missing = inner.filter(
        (one) => one.required && rows.some((row) => !filled(row[one.key])),
      );
      if (missing.length > 0) {
        problems.push(
          bound
            ? { key: "problem.tier-fee" }
            : { key: "problem.row-required", values: {}, field: missing[0]! },
        );
      }
      for (const row of rows) {
        for (const one of inner) {
          const wrong = boundsProblem(one, row[one.key]);
          if (wrong) problems.push(wrong);
        }
      }
      if (bound) {
        const ends = rows.map((row) => integer(row[bound.key]));
        // An open band before the last hides the rest, and the ends must climb.
        if (ends.slice(0, -1).some((end) => end === null)) {
          problems.push({ key: "problem.open-tier" });
        }
        const set = ends.flatMap((end) => (end === null ? [] : [end]));
        if (set.some((end, at) => at > 0 && end <= set[at - 1]!)) {
          problems.push({ key: "problem.tier-order" });
        }
      }
      continue;
    }
    if (field.required && !filled(value)) {
      problems.push({ key: "problem.required", field });
      continue;
    }
    const wrong = boundsProblem(field, value);
    if (wrong) problems.push(wrong);
  }
  if (type.atLeastOneOf.length > 0 && !type.atLeastOneOf.some((key) => filled(config[key]))) {
    problems.push({ key: "problem.one-of" });
  }
  for (const [low, high] of rangesOf(fields)) {
    const [from, to] = [integer(config[low.key]), integer(config[high.key])];
    if (from !== null && to !== null && from > to) problems.push({ key: "problem.range" });
  }
  return problems;
}

/** Whether every rule the form can check is one the server would take. */
export const rulesAreValid = (rules: readonly Rule[], types: readonly RuleType[]) =>
  rules.every((rule) => problemsOf(rule, typeOf(types, rule.type)).length === 0);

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
            : words("tier-up-to", {
                bound:
                  rule.type === "tiered_by_price" && typeof row.upToCurrency === "string"
                    ? reading.money(end, row.upToCurrency)
                    : by(end),
                fee,
              });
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
