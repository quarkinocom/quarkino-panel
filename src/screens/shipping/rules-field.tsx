"use client";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { CheckboxGroup } from "@/components/ui/checkbox-group";
import { Combobox } from "@/components/ui/combobox";
import {
  FormField,
  FormFieldBoundary,
  useFormField,
  useFormFieldLabelId,
} from "@/components/ui/form-field";
import { NativeSelect } from "@/components/ui/native-select";
import { NumberInput } from "@/components/ui/number-input";
import { RepeaterInput } from "@/components/ui/repeater-input";
import { Skeleton } from "@/components/ui/skeleton";
import { TagsInput } from "@/components/ui/tags-input";
import { majorToMinorUnits, minorToMajorUnits } from "@/lib/format";
import { registerField, type FieldControlProps } from "@/lib/forms/registry";
import type { FieldChoice } from "@/lib/pages/binding";
import { Chips } from "@/lib/pages/cells";
import { usePage } from "@/lib/pages/PageProvider";

import {
  useCarriers,
  useCountries,
  useGroups,
  useOrderCurrencyKeys,
  useProductKinds,
  useProvinces,
  useShopCurrency,
} from "./lists";
import {
  asRules,
  currencyOf,
  integer,
  kindOfRule,
  newRule,
  problemsOf,
  rowsOf,
  RULE_TYPES,
  rulesAreValid,
  strings,
  summaryOf,
  typesOf,
  type Bound,
  type Rule,
  type RuleInput,
  type RuleNames,
} from "./rules";

export const RULES = "SHIPPING_RULES";
export const REGIONS = "SHIPPING_REGIONS";

type Config = Record<string, unknown>;

/** The config with these keys set, and each taken away where nothing is left in it. */
function withKeys(config: Config, patch: Config): Config {
  const next = { ...config };
  for (const [key, value] of Object.entries(patch)) {
    if (value === null || value === undefined || (Array.isArray(value) && value.length === 0)) {
      delete next[key];
    } else {
      next[key] = value;
    }
  }
  return next;
}
const withKey = (config: Config, key: string, value: unknown) => withKeys(config, { [key]: value });

/** Sets keys of a rule's config. */
type Patch = (patch: Config) => void;

/** A number that reads in one unit and is kept in another. */
interface Scale {
  read(stored: number): number;
  write(typed: number): number;
}
const scaled = (factor: number): Scale => ({
  read: (stored) => stored / factor,
  write: (typed) => Math.round(typed * factor),
});
const ONE = scaled(1);
const KG = scaled(1000);
const CM = scaled(10);
const PERCENT = scaled(100);
const moneyIn = (currency: string): Scale => ({
  read: (stored) => minorToMajorUnits(stored, currency),
  write: (typed) => majorToMinorUnits(typed, currency),
});

function Amount({
  value,
  onChange,
  scale,
  unit,
  min = 0,
  max,
  placeholder,
  label,
  disabled,
  money,
}: {
  value: unknown;
  onChange: (stored: number | null) => void;
  scale: Scale;
  unit?: string;
  min?: number;
  max?: number;
  placeholder?: string;
  label?: string;
  disabled?: boolean;
  money?: boolean;
}) {
  const stored = integer(value);
  return (
    <NumberInput
      aria-label={label}
      value={stored === null ? null : scale.read(stored)}
      onChange={(typed) => onChange(typed === null ? null : scale.write(typed))}
      min={min}
      max={max}
      controls={false}
      words={money}
      unit={unit}
      placeholder={placeholder}
      disabled={disabled}
    />
  );
}

/** Choices with any chosen code the list does not have, so nothing chosen is hidden. */
const withChosen = (options: FieldChoice[], chosen: string[], name: (code: string) => string) => [
  ...options,
  ...chosen
    .filter((code) => !options.some(({ value }) => value === code))
    .map((code) => ({ value: code, label: name(code) })),
];

/**
 * Provinces, picked country by country. A code carries its country before the
 * dash (`IR-07`), so the countries already in use are read off the codes.
 */
export function RegionPicker({
  value,
  onChange,
  countries: given = [],
  disabled,
}: {
  value: string[];
  onChange: (next: string[]) => void;
  countries?: readonly string[];
  disabled?: boolean;
}) {
  const { words } = usePage().reading;
  const countries = useCountries();
  const [added, setAdded] = React.useState<string[]>([]);
  const shown = [
    ...new Set([...given, ...value.map((code) => code.split("-")[0]!), ...added]),
  ].filter(Boolean);
  const provinces = useProvinces(shown);
  return (
    <div className="flex flex-col gap-3">
      {(countries.failed || provinces.failed) && (
        <p className="text-theme-sm text-foreground-muted">{words("places-failed")}</p>
      )}
      <Combobox
        multiple
        options={withChosen(provinces.options, value, provinces.name)}
        value={value}
        onValueChange={onChange}
        placeholder={shown.length === 0 ? words("regions-pick-country") : undefined}
        disabled={disabled}
      />
      <FormFieldBoundary>
        <NativeSelect
          aria-label={words("regions-of-country")}
          value=""
          disabled={disabled || countries.failed}
          onChange={(event) => {
            const code = event.target.value;
            if (code) setAdded((now) => [...now, code]);
          }}
        >
          <option value="">{words("regions-of-country")}</option>
          {countries.options
            .filter(({ value: code }) => !shown.includes(code))
            .map((one) => (
              <option key={one.value} value={one.value}>
                {one.label}
              </option>
            ))}
        </NativeSelect>
      </FormFieldBoundary>
    </div>
  );
}

function Tiers({
  rule,
  bound,
  currency,
  set,
  disabled,
}: {
  rule: Rule;
  bound: Bound;
  currency: string | null;
  set: Patch;
  disabled?: boolean;
}) {
  const { words } = usePage().reading;
  const rows = Array.isArray(rule.config?.tiers) ? rowsOf(rule.config?.tiers) : [];
  const money = currency ? moneyIn(currency) : null;
  const upTo = bound === "upToMinor" ? money : KG;
  return (
    <RepeaterInput<Config>
      value={rows}
      onChange={(next) => set({ tiers: next })}
      createRow={() => (currency && rule.config?.currency === undefined ? { currency } : {})}
      addLabel={words("tier-add")}
      disabled={disabled || !money}
      columns={[
        {
          key: "bound",
          header: words(bound === "upToMinor" ? "tier-up-to-amount" : "tier-up-to-weight"),
          render: (cell) =>
            upTo && (
              <Amount
                label={cell.label}
                value={cell.row[bound]}
                scale={upTo}
                unit={bound === "upToMinor" ? (currency ?? undefined) : words("unit-kg")}
                placeholder={words("tier-open-placeholder")}
                money={bound === "upToMinor"}
                disabled={cell.disabled}
                onChange={(next) => cell.update(withKey(cell.row, bound, next))}
              />
            ),
        },
        {
          key: "fee",
          header: words("tier-fee"),
          render: (cell) =>
            money && (
              <Amount
                label={cell.label}
                value={cell.row.amountMinor}
                scale={money}
                unit={currency ?? undefined}
                money
                disabled={cell.disabled}
                onChange={(next) => cell.update(withKey(cell.row, "amountMinor", next))}
              />
            ),
        },
      ]}
    />
  );
}

/** One input of a rule, under its own label. */
function RuleInputField({
  rule,
  input,
  set,
  shop,
  waiting,
  disabled,
}: {
  rule: Rule;
  input: RuleInput;
  set: Patch;
  shop: string | null;
  /** The shop's currency is still being read. */
  waiting: boolean;
  disabled?: boolean;
}) {
  const { words } = usePage().reading;
  const config = rule.config ?? {};
  const value = config[input.key];
  const currency = currencyOf(rule, shop);
  const label = words(`label.${rule.type}.${input.key}`);
  const inOrders = useOrderCurrencyKeys(rule.type);
  // The server reads such an amount in the currency the cart is priced in.
  const help =
    input.as === "collections"
      ? words("help.collections")
      : [...inOrders].some((key) => key === input.key || key.startsWith(`${input.key}.`))
        ? words("help.order-currency")
        : undefined;
  const type = RULE_TYPES[rule.type]!;
  const put = (next: unknown) => set({ [input.key]: next });

  const control = (() => {
    switch (input.as) {
      case "money":
        return currency ? (
          <Amount
            value={value}
            scale={moneyIn(currency)}
            unit={currency}
            money
            disabled={disabled}
            onChange={(next) =>
              // An amount typed where the rule may name its currency is pinned
              // to the shop's, so a basket in another currency is converted
              // rather than misread.
              set({
                [input.key]: next,
                ...(type.currency && next !== null && config.currency === undefined
                  ? { currency }
                  : {}),
              })
            }
          />
        ) : waiting ? (
          <Skeleton className="h-11 w-full" />
        ) : (
          <p className="text-theme-sm text-foreground-muted">{words("no-currency")}</p>
        );
      case "weight":
        return (
          <Amount
            value={value}
            scale={KG}
            unit={words("unit-kg")}
            disabled={disabled}
            onChange={put}
          />
        );
      case "length":
        return (
          <Amount
            value={value}
            scale={CM}
            unit={words("unit-cm")}
            min={1}
            disabled={disabled}
            onChange={put}
          />
        );
      case "count":
        return <Amount value={value} scale={ONE} disabled={disabled} onChange={put} />;
      case "divisor":
        return <Amount value={value} scale={ONE} min={1} disabled={disabled} onChange={put} />;
      case "percent":
        return (
          <Amount
            value={value}
            scale={PERCENT}
            unit={words("unit-percent")}
            max={100}
            disabled={disabled}
            onChange={put}
          />
        );
      case "countries":
        return <Countries value={strings(value)} onChange={put} disabled={disabled} />;
      case "regions":
        return (
          <RegionPicker
            value={strings(value)}
            countries={strings(config.countries)}
            onChange={put}
            disabled={disabled}
          />
        );
      case "collections":
        return <TagsInput value={strings(value)} onValueChange={put} disabled={disabled} />;
      case "kinds":
        return <Kinds value={strings(value)} onChange={put} disabled={disabled} />;
      case "groups":
        return <Groups value={strings(value)} onChange={put} disabled={disabled} />;
      case "carrier":
        return (
          <Carrier
            value={typeof value === "string" ? value : ""}
            onChange={(next) => put(next || null)}
            disabled={disabled}
          />
        );
      case "tiers":
        return (
          <Tiers
            rule={rule}
            bound={input.bound}
            currency={currency}
            set={set}
            disabled={disabled}
          />
        );
    }
  })();

  return (
    <FormField
      label={label}
      description={help}
      required={type.required?.includes(input.key) || input.as === "tiers"}
      className={input.as === "tiers" || input.as === "regions" ? "sm:col-span-2" : undefined}
    >
      {control}
    </FormField>
  );
}

/** The kinds the instance sells, a module's included, and any a rule names that it no longer lists. */
function Kinds({
  value,
  onChange,
  disabled,
}: {
  value: string[];
  onChange: (next: string[]) => void;
  disabled?: boolean;
}) {
  const kinds = useProductKinds();
  const known = new Set(kinds.options.map(({ value: one }) => one));
  return (
    <CheckboxGroup
      options={[
        ...kinds.options,
        ...value.filter((kind) => !known.has(kind)).map((kind) => ({ value: kind, label: kind })),
      ]}
      value={value}
      disabled={disabled}
      onValueChange={onChange}
    />
  );
}

function Countries({
  value,
  onChange,
  disabled,
}: {
  value: string[];
  onChange: (next: string[]) => void;
  disabled?: boolean;
}) {
  const { words } = usePage().reading;
  const countries = useCountries();
  return (
    <div className="flex flex-col gap-2">
      {countries.failed && (
        <p className="text-theme-sm text-foreground-muted">{words("places-failed")}</p>
      )}
      <Combobox
        multiple
        options={withChosen(countries.options, value, countries.name)}
        value={value}
        onValueChange={onChange}
        disabled={disabled}
      />
    </div>
  );
}

function Groups({
  value,
  onChange,
  disabled,
}: {
  value: string[];
  onChange: (next: string[]) => void;
  disabled?: boolean;
}) {
  const groups = useGroups();
  return (
    <Combobox
      multiple
      options={withChosen(groups.options, value, groups.name)}
      value={value}
      onValueChange={onChange}
      disabled={disabled}
    />
  );
}

function Carrier({
  value,
  onChange,
  disabled,
}: {
  value: string;
  onChange: (next: string) => void;
  disabled?: boolean;
}) {
  const carriers = useCarriers();
  const options = withChosen(carriers.options, value ? [value] : [], carriers.name);
  return (
    <NativeSelect
      value={value}
      disabled={disabled}
      onChange={(event) => onChange(event.target.value)}
    >
      <option value="" />
      {options.map((one) => (
        <option key={one.value} value={one.value}>
          {one.label}
        </option>
      ))}
    </NativeSelect>
  );
}

/** The names a summary reads codes by, from the lists the rules need. */
function useNames(rules: readonly Rule[]): RuleNames {
  const uses = (type: string) => rules.some((rule) => rule.type === type);
  const countries = useCountries(uses("destination"));
  const regions = useProvinces(
    rules.flatMap((rule) =>
      rule.type === "destination"
        ? strings(rule.config?.regions).map((code) => code.split("-")[0]!)
        : [],
    ),
  );
  const groups = useGroups(uses("customer_group"));
  const carriers = useCarriers(uses("provider_quote"));
  const kinds = useProductKinds();
  return {
    country: countries.name,
    region: regions.name,
    group: groups.name,
    carrier: carriers.name,
    kind: kinds.name,
  };
}

/** What the rules of a method say, in their order, read from their codes' names. */
export function useRuleSummaries(rules: readonly Rule[]): string[] {
  const { reading } = usePage();
  const shop = useShopCurrency().code;
  const names = useNames(rules);
  return rules.map((rule) => summaryOf(rule, { reading, shop, names }));
}

function RuleCard({
  rule,
  index,
  count,
  summary,
  shop,
  waiting,
  checked,
  disabled,
  onChange,
  onMove,
  onRemove,
}: {
  rule: Rule;
  index: number;
  count: number;
  summary: string;
  shop: string | null;
  waiting: boolean;
  checked: boolean;
  disabled?: boolean;
  onChange: (next: Rule) => void;
  onMove: (by: -1 | 1) => void;
  onRemove: () => void;
}) {
  const { words } = usePage().reading;
  const kind = kindOfRule(rule.type);
  const type = RULE_TYPES[rule.type];
  const name = kind ? words(`rule.${rule.type}`) : rule.type;
  const problems = checked ? problemsOf(rule) : [];
  const set: Patch = (patch) => onChange({ ...rule, config: withKeys(rule.config ?? {}, patch) });
  const n = index + 1;
  return (
    <li
      data-rule={index}
      tabIndex={-1}
      className="rounded-panel border-border flex flex-col gap-4 border p-4"
    >
      <div className="flex flex-wrap items-start gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className="text-foreground-muted tabular-nums">
              {words("rule-number", { n })}
            </span>
            <bdi className="text-foreground font-medium">{name}</bdi>
            <Chips chips={[{ label: words(kind ?? "module-rule"), tone: "neutral" }]} />
          </span>
          <p className="text-theme-sm text-foreground-muted">{summary}</p>
        </div>
        <div className="flex items-center gap-1">
          {index > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              disabled={disabled}
              data-move="-1"
              aria-label={words("move-up", { n })}
              onClick={() => onMove(-1)}
            >
              <ArrowUp className="size-4" aria-hidden="true" />
            </Button>
          )}
          {index < count - 1 && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              disabled={disabled}
              data-move="1"
              aria-label={words("move-down", { n })}
              onClick={() => onMove(1)}
            >
              <ArrowDown className="size-4" aria-hidden="true" />
            </Button>
          )}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            disabled={disabled}
            aria-label={words("remove-rule", { n })}
            onClick={onRemove}
          >
            <Trash2 className="size-4" aria-hidden="true" />
          </Button>
        </div>
      </div>
      {type ? (
        <>
          <p className="text-theme-xs text-foreground-muted">{words(`about.${rule.type}`)}</p>
          <div className="grid gap-4 sm:grid-cols-2">
            {type.inputs.map((input) => (
              <RuleInputField
                key={input.key}
                rule={rule}
                input={input}
                set={set}
                shop={shop}
                waiting={waiting}
                disabled={disabled}
              />
            ))}
          </div>
        </>
      ) : (
        <p className="text-theme-xs text-foreground-muted">{words("about.module")}</p>
      )}
      {problems.length > 0 && (
        <ul className="text-theme-sm text-danger flex flex-col gap-1">
          {problems.map((problem, at) => (
            <li key={at}>
              {words(problem.key, {
                field: problem.values?.key ? words(`label.${rule.type}.${problem.values.key}`) : "",
              })}
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

/**
 * The rules of a method, each with its own inputs and a line that says what it
 * does. The order is the order the server runs them in, so it can be changed.
 */
function RulesField({ value, onChange, disabled }: FieldControlProps<Rule[]>) {
  const { words } = usePage().reading;
  const field = useFormField({ role: "group" });
  const labelId = useFormFieldLabelId();
  const rules = asRules(value);
  const { code: shop, loading: waiting } = useShopCurrency();
  const summaries = useRuleSummaries(rules);
  const [adding, setAdding] = React.useState("");
  const list = React.useRef<HTMLOListElement>(null);
  // A moved rule keeps the focus: the cards are drawn by their place, so the
  // button that was pressed now belongs to the rule that took that place.
  const [moved, setMoved] = React.useState<{ at: number; by: -1 | 1 } | null>(null);
  React.useEffect(() => {
    if (moved === null) return;
    const card = list.current?.querySelector<HTMLElement>(`[data-rule="${moved.at}"]`);
    (card?.querySelector<HTMLElement>(`[data-move="${moved.by}"]`) ?? card)?.focus();
  }, [moved]);
  const isDisabled = disabled ?? Boolean(field.disabled);
  const checked = field["aria-invalid"] === true;

  const move = (index: number, by: -1 | 1) => {
    const next = [...rules];
    [next[index], next[index + by]] = [next[index + by]!, next[index]!];
    onChange(next);
    setMoved({ at: index + by, by });
  };

  return (
    <div
      id={field.id}
      role="group"
      aria-labelledby={labelId}
      aria-describedby={field["aria-describedby"]}
      className="flex w-full min-w-0 flex-col gap-4"
    >
      <FormFieldBoundary>
        {rules.length === 0 ? (
          <p className="text-theme-sm text-foreground-muted">{words("no-rules-yet")}</p>
        ) : (
          <ol ref={list} className="flex flex-col gap-3">
            {rules.map((rule, index) => (
              <RuleCard
                key={index}
                rule={rule}
                index={index}
                count={rules.length}
                summary={summaries[index]!}
                shop={shop}
                waiting={waiting}
                checked={checked}
                disabled={isDisabled}
                onChange={(next) => onChange(rules.map((one, at) => (at === index ? next : one)))}
                onMove={(by) => move(index, by)}
                onRemove={() => onChange(rules.filter((_, at) => at !== index))}
              />
            ))}
          </ol>
        )}
        <div className="flex flex-wrap items-end gap-3">
          <FormField label={words("rule-to-add")} className="min-w-0 flex-1">
            <NativeSelect
              value={adding}
              disabled={isDisabled}
              onChange={(event) => setAdding(event.target.value)}
            >
              <option value="" />
              {(["gate", "price"] as const).map((kind) => (
                <optgroup key={kind} label={words(`kind-${kind}`)}>
                  {typesOf(kind).map((type) => (
                    <option key={type} value={type}>
                      {words(`rule.${type}`)}
                    </option>
                  ))}
                </optgroup>
              ))}
            </NativeSelect>
          </FormField>
          <Button
            type="button"
            variant="outline"
            disabled={isDisabled || !adding}
            onClick={() => {
              onChange([...rules, newRule(adding)]);
              setAdding("");
            }}
          >
            <Plus className="size-4" aria-hidden="true" />
            {words("add-rule")}
          </Button>
        </div>
      </FormFieldBoundary>
    </div>
  );
}

function RegionsField({ value, onChange, disabled }: FieldControlProps<string[]>) {
  return <RegionPicker value={strings(value)} onChange={onChange} disabled={disabled} />;
}

registerField<Rule[]>(
  RULES,
  {
    control: RulesField,
    empty: () => [],
    parse: asRules,
    isEmpty: (value) => asRules(value).length === 0,
    validate: (value) => (rulesAreValid(asRules(value)) ? null : { key: "rows-invalid" }),
  },
  // A reload while developing runs this module again.
  { replace: true },
);

registerField<string[]>(
  REGIONS,
  {
    control: RegionsField,
    empty: () => [],
    parse: strings,
    isEmpty: (value) => strings(value).length === 0,
  },
  { replace: true },
);
