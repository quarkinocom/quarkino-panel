import type { Answer, Body } from "@/lib/api/shapes";
import type { FieldMetadata, FormValues } from "@/lib/forms/types";
import type { Reading } from "@/lib/pages/binding";

export type SaleRules = Answer<"getContentTypeSaleRules">;
type Panel = SaleRules["panels"][number];
type Rule = Panel["fields"][number];
export type SaleBody = Body<"setContentTypeSaleRules">;

/** The group the switch itself is in. A panel's begins with `panel-`. */
const SELLING = "selling";

const NUMBERS = ["number", "percent", "money", "duration_hours"];
const UNITS: Readonly<Record<string, string>> = {
  money: "minor",
  duration_hours: "hours",
  percent: "percent",
};
const listed = (value: unknown): value is unknown[] => Array.isArray(value);

/** Only words: it asks for nothing and holds nothing. */
export const isNotice = ({ type }: Rule) => type === "alert";

function controlOf(rule: Rule, value: unknown): string {
  if (rule.type === "boolean") return "BOOLEAN";
  if (NUMBERS.includes(rule.type)) return "NUMBER";
  if (rule.type === "text") return "TEXT";
  const several = rule.type === "multiselect" || listed(value) || rule.maxItems !== undefined;
  // A reference the server sent no choices for is still shown, by its id.
  if (!rule.options) return several ? "PAGE_TAGS" : "PAGE_LATIN";
  return several ? "MULTISELECT" : "SELECT";
}

/** Whether another rule lets this one be set, by what the form holds now. */
function allowed({ dependsOn, disabled }: Rule, values: FormValues): boolean {
  if (!dependsOn) return !disabled;
  const { field, equals = null } = dependsOn;
  return JSON.stringify(values[field] ?? null) === JSON.stringify(equals);
}

function fieldOf(
  rule: Rule,
  rules: SaleRules,
  values: FormValues,
  { words }: Reading,
): FieldMetadata {
  const source = rules.source[rule.key];
  const unit = UNITS[rule.type];
  const help = [
    rule.hint,
    unit && words(unit),
    typeof source === "string" && ["type", "setting", "default"].includes(source)
      ? words(`source-${source}`)
      : null,
  ].filter(Boolean);
  return {
    key: rule.key,
    type: controlOf(rule, rules.values[rule.key]),
    label: rule.label,
    help: help.join(" · ") || undefined,
    required: rule.required,
    readOnly: !allowed(rule, values) || undefined,
    config: {
      min: rule.min,
      max: rule.type === "multiselect" ? rule.maxItems : rule.max,
      maxLength: rule.maxLength,
      options: rule.options?.map(({ value, label }) => ({ value, label: label ?? value })),
    },
  };
}

const groupOf = ({ key }: Panel) => `panel-${key}`;

export const ordered = ({ panels }: SaleRules): Panel[] =>
  panels.toSorted((a, b) => a.sortOrder - b.sortOrder);

/** One group for each panel, after the switch that turns selling on. */
export function formOf(
  rules: SaleRules,
  values: FormValues,
  reading: Reading,
  sells = true,
): FieldMetadata[] {
  const { words } = reading;
  return [
    {
      key: SELLING,
      type: "GROUP",
      label: words("selling"),
      required: false,
      fields: [
        {
          key: "enabled",
          type: "BOOLEAN",
          label: words("is-sold"),
          help: words("is-sold-help"),
          required: false,
          readOnly: !sells || undefined,
        },
      ],
    },
    ...ordered(rules).flatMap((panel) => {
      const own = panel.fields.filter((rule) => !isNotice(rule));
      if (own.length === 0) return [];
      const notices = panel.fields.filter(isNotice).map(({ label }) => label);
      return [
        {
          key: groupOf(panel),
          type: "GROUP",
          label: panel.title,
          help: [panel.description, ...notices].filter(Boolean).join(" ") || undefined,
          required: false,
          fields: own.map((rule) => fieldOf(rule, rules, values, reading)),
        },
      ];
    }),
  ];
}

/** What the form opens on, nested as its groups are. */
export function heldBy(rules: SaleRules): FormValues {
  return {
    [SELLING]: { enabled: rules.enabled },
    ...Object.fromEntries(
      rules.panels.map((panel) => [
        groupOf(panel),
        Object.fromEntries(panel.fields.map(({ key }) => [key, rules.values[key] ?? undefined])),
      ]),
    ),
  };
}

/** The groups taken apart: rule keys are one namespace across the panels. */
export const flat = (values: FormValues): FormValues =>
  Object.assign({}, ...Object.values(values)) as FormValues;

const sent = (value: unknown) =>
  value === undefined || value === "" ? null : (value as string | number | boolean | string[]);

/** Only what was changed and may be: a rule sent back as it was becomes this type's own. */
export function bodyOf(rules: SaleRules, form: FormValues): SaleBody {
  const values = flat(form);
  const patch = rules.panels
    .flatMap(({ fields }) => fields)
    .filter((rule) => !isNotice(rule) && allowed(rule, values))
    .flatMap((rule): [string, unknown][] => {
      const now = sent(values[rule.key]);
      const before = sent(rules.values[rule.key]);
      // Nothing chosen and nothing switched on, where there was no value: how an
      // untouched control says it.
      if (before === null && (now === false || (listed(now) && now.length === 0))) return [];
      return JSON.stringify(now) === JSON.stringify(before) ? [] : [[rule.key, now]];
    });
  return {
    updatedAt: rules.updatedAt,
    ...(values.enabled !== undefined &&
      values.enabled !== rules.enabled && { enabled: values.enabled === true }),
    ...(patch.length > 0 && { values: Object.fromEntries(patch) }),
  };
}

export const isEmpty = ({ enabled, values }: SaleBody) => enabled === undefined && !values;

/** A refusal's fields, by where the form has them. */
export function placed(rules: SaleRules, fields: Readonly<Record<string, string>>) {
  const at = new Map(
    rules.panels.flatMap((panel) =>
      panel.fields.map(({ key }) => [key, `${groupOf(panel)}.${key}`] as const),
    ),
  );
  return Object.fromEntries(
    Object.entries(fields).map(([name, message]) => [
      at.get(name.replace(/^values\./, "")) ?? name,
      message,
    ]),
  );
}

/** A rule's value as a person reads it. */
export function shown(rule: Rule | undefined, value: unknown, { words, locale }: Reading): string {
  if (value === null || value === undefined || value === "") return words("not-set");
  if (typeof value === "boolean") return words(value ? "yes" : "no");
  if (typeof value === "number") return new Intl.NumberFormat(locale).format(value);
  const named = (one: string) =>
    rule?.options?.find((option) => option.value === one)?.label ?? one;
  if (Array.isArray(value))
    return value.length > 0 ? (value as string[]).map(named).join(", ") : words("not-set");
  return named(String(value));
}
