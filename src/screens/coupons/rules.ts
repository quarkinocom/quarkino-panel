/**
 * A coupon's rules as an operator edits them: conditions, discounts, and what
 * the form does not change.
 *
 * Which rule types there are, whether each is a condition or a discount, and
 * what each one's settings are, is the server's to say
 * (`GET /admin/coupons/rule-types`). The form draws a row for each rule and a
 * control for each setting the type declares. Every condition has to pass for a
 * code to apply, so the conditions are a plain list joined by "and".
 *
 * A rule is kept as it came while nobody changes it, and a setting the type
 * does not declare survives a change. A rule of a type the server no longer
 * offers (`legacy`), or does not list at all, is shown and sent back untouched.
 */
import type { Row } from "@/lib/api/shapes";

/** One rule, as the server keeps it. */
export interface Rule {
  type: string;
  config?: Record<string, unknown>;
}

/** One rule type, as the server describes it. */
export type RuleType = Row<"listCouponRuleTypes", "items">;
/** One setting of a rule type. */
export type Setting = RuleType["settings"][number];

/** Where a rule is drawn: as a condition, as a discount, or kept as it came. */
export type Place = "gate" | "effect" | "kept";

/** One row of the field. */
export interface RuleRow {
  /** For React, and for nothing the server sees. */
  id: string;
  /** Empty until the operator chooses one. */
  type: string;
  /** Every setting it holds, the ones the form draws and the ones it does not. */
  config: Record<string, unknown>;
  /** The rule it was read from, sent back as it came while nobody changes it. */
  origin?: Rule;
  touched: boolean;
  /** Where a row whose type is not chosen yet was added. */
  side?: "gate" | "effect";
  /** A condition added among those on the cart, before its type is chosen. */
  group?: "cart";
}

/** Everything the field holds. */
export interface RulesModel {
  rows: RuleRow[];
  /** Whether the operator changed anything: untouched rules are never sent. */
  dirty: boolean;
  /** The types the form was drawn with, so its problems can be found without it. */
  types?: readonly RuleType[];
}

let made = 0;
const nextId = () => `rule-${++made}`;

export function blankRow(side: "gate" | "effect", type = ""): RuleRow {
  return { id: nextId(), type, config: {}, touched: true, side };
}

/** The type a rule names, as the server describes it. */
export const typeOf = (types: readonly RuleType[], type: string) =>
  types.find((one) => one.type === type);

/** Where a row is drawn, by what its type is. */
export function placeOf(row: RuleRow, types: readonly RuleType[]): Place {
  if (row.type === "") return row.side ?? "gate";
  const type = typeOf(types, row.type);
  if (!type || type.legacy) return "kept";
  return type.kind;
}

/** The types an operator may add on one side: never a legacy one. */
export const offeredTypes = (types: readonly RuleType[], side: "gate" | "effect") =>
  types.filter((one) => one.kind === side && !one.legacy);

/** The server's rules, as the field opens on them. */
export function readRules(rules: readonly Rule[] | undefined): RulesModel {
  return {
    rows: (rules ?? []).map((rule) => ({
      id: nextId(),
      type: rule.type,
      config: { ...(rule.config ?? {}) },
      origin: rule,
      touched: false,
    })),
    dirty: false,
  };
}

/** The rules the field sends: an untouched one exactly as it came. */
export function writeRules(model: RulesModel): Rule[] {
  return model.rows
    .filter((row) => row.type !== "")
    .map((row) =>
      row.origin && !row.touched ? row.origin : { type: row.type, config: { ...row.config } },
    );
}

/** Whether a setting holds anything: an empty list or text is nothing. */
export function isSet(value: unknown): boolean {
  if (value === undefined || value === null || value === "") return false;
  return !Array.isArray(value) || value.length > 0;
}

/** The config with one setting changed; a setting emptied is left out. */
export function withSetting(
  config: Record<string, unknown>,
  name: string,
  value: unknown,
): Record<string, unknown> {
  const next = { ...config };
  if (isSet(value)) next[name] = value;
  else delete next[name];
  return next;
}

const isSetting = (raw: unknown): raw is Setting =>
  typeof raw === "object" &&
  raw !== null &&
  typeof (raw as Setting).name === "string" &&
  typeof (raw as Setting).kind === "string";

/** The settings of one row of a `rows` setting, as far as they can be read. */
export const rowSettings = (setting: Setting): Setting[] =>
  (setting.fields ?? []).filter(isSetting);

/** The rows a `rows` setting holds, each an object of its own. */
export const rowsOf = (value: unknown): Record<string, unknown>[] =>
  Array.isArray(value)
    ? value.map((one) =>
        typeof one === "object" && one !== null ? (one as Record<string, unknown>) : {},
      )
    : [];

/* ---- Validation -------------------------------------------------------- */

/** What is wrong, as a key under the field's own words, by where it is. */
export interface Problem {
  /** A row's id, or `<row>.<setting>`, or `<row>.<setting>.<n>.<setting>`. */
  at: string;
  key: string;
  values?: Record<string, number>;
  /** The server's own sentence, in place of a key. */
  said?: string;
}

function settingProblem(setting: Setting, value: unknown): Omit<Problem, "at"> | null {
  if (!isSet(value)) return setting.required ? { key: "required" } : null;
  switch (setting.kind) {
    case "number": {
      if (typeof value !== "number" || !Number.isInteger(value)) return { key: "whole" };
      const { min, max } = setting;
      if ((min !== undefined && value < min) || (max !== undefined && value > max)) {
        if (min !== undefined && max !== undefined) return { key: "between", values: { min, max } };
        return min !== undefined
          ? { key: "at-least", values: { min } }
          : { key: "at-most", values: { max: max! } };
      }
      return null;
    }
    case "list":
      return Array.isArray(value) ? null : { key: "required" };
    default:
      return null;
  }
}

const orderOf = (value: unknown): number | null => {
  if (typeof value === "number") return value;
  const at = typeof value === "string" ? Date.parse(value) : Number.NaN;
  return Number.isNaN(at) ? null : at;
};

/**
 * What the settings owe each other, as the server declares it: some of which one
 * is needed, and pairs whose second comes after the first.
 */
function togetherProblems(
  at: string,
  holds: Record<string, unknown>,
  { atLeastOneOf = [], increasing = [] }: Partial<Pick<RuleType, "atLeastOneOf" | "increasing">>,
): Problem[] {
  const problems: Problem[] = [];
  if (atLeastOneOf.length > 0 && !atLeastOneOf.some((name) => isSet(holds[name]))) {
    // Beside each of two, and once where there are many.
    const beside = atLeastOneOf.length > 2 ? atLeastOneOf.slice(0, 1) : atLeastOneOf;
    problems.push(...beside.map((name) => ({ at: `${at}.${name}`, key: "one-of" })));
  }
  for (const [first, second] of increasing) {
    const from = orderOf(holds[first!]);
    const to = orderOf(holds[second!]);
    if (from !== null && to !== null && to <= from)
      problems.push({ at: `${at}.${second}`, key: "after" });
  }
  return problems;
}

/**
 * What the server found wrong inside the rules it was sent, on the rows they are
 * now: `[1].config.maxTotal` is the second rule sent, and a row with no type is not sent.
 */
export function refusedProblems(
  model: RulesModel,
  inside: Readonly<Record<string, string>>,
): Problem[] {
  const sent = model.rows.filter((row) => row.type !== "");
  return Object.entries(inside).flatMap(([path, said]) => {
    const [, index, setting] = /^\[(\d+)\](?:\.config\.(.+)|\..*)?$/.exec(path) ?? [];
    const row = index === undefined ? undefined : sent[Number(index)];
    if (!row) return [];
    const inner = setting?.replace(/\[(\d+)\]\.?/g, ".$1.").replace(/\.$/, "");
    return [{ at: inner ? `${row.id}.${inner}` : row.id, key: "refused", said }];
  });
}

export function problemsOf(model: RulesModel): Problem[] {
  const problems: Problem[] = [];
  // Rules nobody touched go back as they came, so they are not this form's to refuse.
  if (!model.dirty) return problems;
  const types = model.types ?? [];
  for (const row of model.rows) {
    if (row.type === "") {
      problems.push({ at: row.id, key: "choose-what" });
      continue;
    }
    if (!row.touched) continue;
    const type = typeOf(types, row.type);
    if (!type || type.legacy) continue;
    problems.push(...togetherProblems(row.id, row.config, type));
    for (const setting of type.settings) {
      const value = row.config[setting.name];
      const at = `${row.id}.${setting.name}`;
      const found = settingProblem(setting, value);
      if (found) problems.push({ at, ...found });
      if (setting.kind === "rows" && isSet(value)) {
        rowsOf(value).forEach((one, n) => {
          for (const inner of rowSettings(setting)) {
            const wrong = settingProblem(inner, one[inner.name]);
            if (wrong) problems.push({ at: `${at}.${n}.${inner.name}`, ...wrong });
          }
          problems.push(
            ...togetherProblems(`${at}.${n}`, one, { atLeastOneOf: setting.atLeastOneOf }),
          );
        });
      }
    }
  }
  return problems;
}

/** A value of the field, as the form may hand it back. */
export function isRulesModel(value: unknown): value is RulesModel {
  return (
    typeof value === "object" &&
    value !== null &&
    Array.isArray((value as RulesModel).rows) &&
    typeof (value as RulesModel).dirty === "boolean"
  );
}

/** What the field holds, whatever it was given. */
export function modelOf(raw: unknown): RulesModel {
  if (isRulesModel(raw)) return raw;
  return readRules(Array.isArray(raw) ? (raw as Rule[]) : []);
}

/** A name the server gave in code, said as words: `BUY_X_GET_Y` is "Buy x get y". */
export function humanised(code: string): string {
  const words = code
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/[_.-]+/g, " ")
    .trim()
    .toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}
