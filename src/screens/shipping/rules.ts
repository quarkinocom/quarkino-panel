import type { Answer } from "@/lib/api/shapes";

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
}

type Descriptors = Answer<"getShippingDescriptors">;
/** One rule type, as the server describes it. */
export type RuleType = Descriptors["ruleTypes"][number];
export type TopField = NonNullable<RuleType["fields"]>[number];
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

/** The types an operator may add on one side, in the order the server lists them. */
export const offeredTypes = (types: readonly RuleType[], kind: RuleType["kind"]) =>
  types.filter((one) => one.kind === kind && fieldsOf(one) !== null);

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
      if (field.key === "currency") return "currency";
      return BY_KEY[field.key] === "carrier" ? "carrier" : "text";
  }
}

/** Whether the fields name the currency their amounts are written in. */
export const namesCurrency = (fields: readonly RuleField[]) =>
  fields.some((field) => controlOf(field) === "currency");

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
