"use client";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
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
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { NumberInput } from "@/components/ui/number-input";
import { RepeaterInput } from "@/components/ui/repeater-input";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { TagsInput } from "@/components/ui/tags-input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/cn";
import { majorToMinorUnits, minorToMajorUnits } from "@/lib/format";
import type { FieldControlProps } from "@/lib/forms/registry";
import type { FieldChoice } from "@/lib/pages/binding";
import { Chips } from "@/lib/pages/cells";
import { usePage } from "@/lib/pages/PageProvider";
import { useRefusal } from "@/lib/pages/refusal";

import {
  useCarrierQuotes,
  useCarriers,
  useCountries,
  useCurrencies,
  useDescriptors,
  useGroups,
  useProductKinds,
  useProvinces,
  useShopCurrency,
} from "./lists";
import {
  boundOf,
  configFrom,
  controlOf,
  currencyIn,
  currencyKeysOf,
  currencyOf,
  fieldName,
  fieldsOf,
  hasAmount,
  inCurrency,
  integer,
  namesCurrency,
  offeredTypes,
  problemsOf,
  rowFieldsOf,
  rowsOf,
  rulesOf,
  strings,
  summaryOf,
  takesCurrency,
  typeName,
  typeOf,
  type Control,
  type Rule,
  type RuleField,
  type RuleList,
  type RuleNames,
  type RuleType,
  type RuleWords,
} from "./rules";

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

/** The screen's own words for the core's rule types, and whether it has one under a key. */
export function useRuleWords(): RuleWords {
  const t = useTranslations("screens.shipping");
  return { has: (key) => t.has(`words.${key}`) };
}

/** The rule types the server describes, a module's included. */
export function useRuleTypes() {
  const descriptors = useDescriptors();
  return {
    types: descriptors.data?.ruleTypes ?? null,
    loading: descriptors.loading,
    failed: descriptors.failed,
  };
}

/** What an input needs beside its own value. */
interface Drawing {
  /** The currency the amounts are written in, once it is known. */
  currency: string | null;
  /** The shop's currency is still being read. */
  waiting: boolean;
  /** The countries the rule names, for the provinces offered. */
  countries: string[];
  label?: string;
  /** Said in an empty box, such as a band left open. */
  placeholder?: string;
  disabled?: boolean;
}

/** One described value as a control, in the units a person reads. */
function FieldInput({
  field,
  value,
  put,
  drawing,
}: {
  field: RuleField;
  value: unknown;
  put: (next: unknown) => void;
  drawing: Drawing;
}) {
  const { words } = usePage().reading;
  const { currency, waiting, disabled, label, placeholder } = drawing;
  // Bounds the server holds a plain number to; a scaled one starts at nothing.
  const bounds = { min: field.minimum ?? 0, max: field.maximum ?? undefined };
  switch (controlOf(field)) {
    case "money":
      return currency ? (
        <Amount
          label={label}
          value={value}
          scale={moneyIn(currency)}
          unit={currency}
          money
          placeholder={placeholder}
          disabled={disabled}
          onChange={put}
        />
      ) : waiting ? (
        <Skeleton className="h-11 w-full" />
      ) : (
        <p className="text-theme-sm text-foreground-muted">{words("no-currency")}</p>
      );
    case "weight":
      return (
        <Amount
          label={label}
          value={value}
          scale={KG}
          unit={words("unit-kg")}
          placeholder={placeholder}
          disabled={disabled}
          onChange={put}
        />
      );
    case "length":
      return (
        <Amount
          label={label}
          value={value}
          scale={CM}
          unit={words("unit-cm")}
          min={1}
          disabled={disabled}
          onChange={put}
        />
      );
    case "percent":
      return (
        <Amount
          label={label}
          value={value}
          scale={PERCENT}
          unit={words("unit-percent")}
          disabled={disabled}
          onChange={put}
        />
      );
    case "count":
    case "integer":
      return (
        <Amount
          label={label}
          value={value}
          scale={ONE}
          {...bounds}
          disabled={disabled}
          onChange={put}
        />
      );
    case "yes-no":
      return (
        <Switch
          aria-label={label}
          checked={value === true}
          disabled={disabled}
          onCheckedChange={(next) => put(next === true)}
        />
      );
    case "choice":
      return (
        <NativeSelect
          aria-label={label}
          value={typeof value === "string" ? value : ""}
          disabled={disabled}
          onChange={(event) => put(event.target.value || null)}
        >
          <option value="" />
          {(field.options ?? []).map((one) => (
            <option key={one} value={one}>
              {one}
            </option>
          ))}
        </NativeSelect>
      );
    case "text":
      return (
        <Input
          aria-label={label}
          dir="ltr"
          spellCheck={false}
          value={typeof value === "string" ? value : ""}
          disabled={disabled}
          onChange={(event) => put(event.target.value || null)}
        />
      );
    case "countries":
      return <Countries value={strings(value)} onChange={put} disabled={disabled} />;
    case "regions":
      return (
        <RegionPicker
          value={strings(value)}
          countries={drawing.countries}
          onChange={put}
          disabled={disabled}
        />
      );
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
    case "entries":
    case "tags":
      return <TagsInput value={strings(value)} onValueChange={put} disabled={disabled} />;
    // Set beside an amount, and a list is drawn by its rule.
    case "currency":
    case "rows":
      return null;
  }
}

/**
 * The rows of a list setting, each a row of its own fields: the bands of a
 * tiered rate are its rows. A row names its currency where the list does, as
 * the rest of the rule does.
 */
function Rows({
  rule,
  field,
  set,
  drawing,
}: {
  rule: Rule;
  field: RuleField;
  set: Patch;
  drawing: Drawing;
}) {
  const { reading } = usePage();
  const { words } = reading;
  const has = useRuleWords();
  const inner = rowFieldsOf(field);
  const drawn = inner.filter((one) => controlOf(one) !== "currency");
  const { currency } = drawing;
  const money = drawn.some((one) => controlOf(one) === "money");
  const bound = boundOf(field);
  const rows = rowsOf(rule.config?.[field.key]);
  return (
    <RepeaterInput<Config>
      value={rows}
      onChange={(next) => set({ [field.key]: next })}
      createRow={() =>
        currency && rule.config?.currency === undefined
          ? Object.fromEntries(currencyKeysOf(inner).map((key) => [key, currency]))
          : {}
      }
      addLabel={words(bound ? "tier-add" : "row-add")}
      disabled={drawing.disabled || (money && !currency)}
      columns={drawn.map((one) => ({
        key: one.key,
        header: fieldName(rule.type, one, `${field.key}-${one.key}`, reading, has),
        render: (cell) => (
          <FieldInput
            field={one}
            value={cell.row[one.key]}
            put={(next) => cell.update(withKey(cell.row, one.key, next))}
            drawing={{
              ...drawing,
              currency: currencyIn(one, cell.row, currency),
              label: cell.label,
              placeholder: one === bound ? words("tier-open-placeholder") : undefined,
              disabled: cell.disabled,
            }}
          />
        ),
      }))}
    />
  );
}

/** One input of a rule, under its own label. */
function RuleInputField({
  rule,
  type,
  field,
  set,
  shop,
  waiting,
  disabled,
}: {
  rule: Rule;
  type: RuleType;
  field: RuleField;
  set: Patch;
  shop: string | null;
  waiting: boolean;
  disabled?: boolean;
}) {
  const { reading } = usePage();
  const { words } = reading;
  const has = useRuleWords();
  const config = rule.config ?? {};
  const fields = fieldsOf(type) ?? [];
  const currency = currencyOf(rule, shop);
  const control = controlOf(field);
  const pinned = namesCurrency(fields);
  const bound = boundOf(field);
  // An amount the rule names no currency for is read in the currency the cart
  // is priced in, and a band's top always is.
  const help =
    control === "entries"
      ? words("help.collections")
      : control === "money" && field.currency === "order" && !pinned
        ? words("help.order-currency")
        : bound?.currency === "order" &&
            rowsOf(config[field.key]).some(
              (row) => integer(row[bound.key]) !== null && !currencyIn(bound, row, null),
            )
          ? words("help.order-currency-bounds")
          : undefined;
  const drawing: Drawing = {
    currency,
    waiting,
    countries: strings(config.countries),
    disabled,
  };
  const put = (next: unknown) =>
    // An amount typed where the rule may name its currency is pinned to the
    // shop's, so a basket in another currency is converted rather than misread.
    set({
      [field.key]: next,
      ...(control === "money" && pinned && next !== null && config.currency === undefined
        ? Object.fromEntries(currencyKeysOf(fields).map((key) => [key, currency]))
        : {}),
    });
  const wide = control === "rows" || control === "regions";
  return (
    <FormField
      label={fieldName(rule.type, field, field.key, reading, has)}
      description={help}
      required={field.required}
      className={wide ? "sm:col-span-2" : undefined}
    >
      {control === "rows" ? (
        <Rows rule={rule} field={field} set={set} drawing={drawing} />
      ) : (
        <FieldInput field={field} value={config[field.key]} put={put} drawing={drawing} />
      )}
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
function useNames(rules: readonly Rule[], types: readonly RuleType[]): RuleNames {
  const uses = (wanted: Control) =>
    rules.some((rule) =>
      (fieldsOf(typeOf(types, rule.type)) ?? []).some((field) => controlOf(field) === wanted),
    );
  const countries = useCountries(uses("countries"));
  const regions = useProvinces(
    rules.flatMap((rule) => strings(rule.config?.regions).map((code) => code.split("-")[0]!)),
  );
  const groups = useGroups(uses("groups"));
  const carriers = useCarriers(uses("carrier"));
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
  const words = useRuleWords();
  const described = useRuleTypes();
  const types = described.types ?? [];
  const shop = useShopCurrency().code;
  const names = useNames(rules, types);
  return rules.map((rule) =>
    summaryOf(rule, { reading, types, shop, names, words, unread: described.failed }),
  );
}

/** The words for a rule's side: a gate keeps a method from being offered, a rate prices it. */
export const sideOf = (type: RuleType | undefined): "gate" | "price" | null =>
  type ? (type.kind === "gate" ? "gate" : "price") : null;

/** A rule's name and the chip that says which side it is on. */
export function RuleHeading({ rule, type }: { rule: Rule; type: RuleType | undefined }) {
  const { reading } = usePage();
  const words = useRuleWords();
  const side = sideOf(type);
  // A type the screen has no words of its own for was brought by an add-on.
  const chips = [
    ...(side ? [{ label: reading.words(side), tone: "neutral" as const }] : []),
    ...(!words.has(`rule.${rule.type}`)
      ? [{ label: reading.words("module-rule"), tone: "neutral" as const }]
      : []),
  ];
  return (
    <>
      <bdi className="text-foreground font-medium">{typeName(type, rule.type, reading, words)}</bdi>
      <Chips chips={chips} />
    </>
  );
}

/** The server's sentence for this rule, where it is the one that was refused. */
function useRefusedRule(index: number): string | null {
  const refusal = useRefusal();
  const params = refusal?.details?.fieldParams as { rules?: { index?: unknown } } | undefined;
  return Number(params?.rules?.index ?? -1) === index ? (refusal?.fields?.rules ?? null) : null;
}

/** The currency a rule's amounts are in. Another one keeps what was typed. */
function RuleCurrency({
  rule,
  fields,
  shop,
  disabled,
  onChange,
}: {
  rule: Rule;
  fields: readonly RuleField[];
  shop: string | null;
  disabled?: boolean;
  onChange: (next: Rule) => void;
}) {
  const { words } = usePage().reading;
  const currencies = useCurrencies();
  const own = currencyOf(rule, null);
  // Until an amount is typed the rule names none, and the shop's is what it will be.
  const typed = hasAmount(rule, fields);
  const value = own ?? (typed ? "" : (shop ?? ""));
  return (
    <FormField label={words("rule-currency")} description={words("rule-currency-help")}>
      <NativeSelect
        value={value}
        disabled={disabled || currencies.options.length === 0}
        onChange={(event) => {
          const next = event.target.value;
          if (next) onChange(inCurrency(rule, fields, own ?? shop, next));
        }}
      >
        {value === "" && <option value="">{words("order-currency")}</option>}
        {withChosen(currencies.options, value ? [value] : [], currencies.name).map((one) => (
          <option key={one.value} value={one.value}>
            {one.label}
          </option>
        ))}
      </NativeSelect>
    </FormField>
  );
}

/** The settings of a rule that declares none, as its maker wrote them. */
function RawConfig({
  rule,
  disabled,
  onChange,
}: {
  rule: Rule;
  disabled?: boolean;
  onChange: (next: Rule) => void;
}) {
  const { words } = usePage().reading;
  // What was typed is shown while it is still what the rule holds: a card is
  // drawn by its place, and another rule may have moved into it.
  const [draft, setDraft] = React.useState<{ text: string; config: Config } | null>(null);
  const typed =
    rule.raw ??
    (draft && draft.config === rule.config
      ? draft.text
      : JSON.stringify(rule.config ?? {}, null, 2));
  return (
    <FormField
      label={words("raw-config")}
      description={words("raw-config-help")}
      error={rule.raw === undefined ? undefined : words("problem.raw")}
    >
      <Textarea
        dir="ltr"
        spellCheck={false}
        rows={5}
        className="font-mono"
        value={typed}
        disabled={disabled}
        onChange={(event) => {
          const next = event.target.value;
          const config = configFrom(next);
          if (config) setDraft({ text: next, config });
          onChange(config ? { type: rule.type, config } : { ...rule, raw: next });
        }}
      />
    </FormField>
  );
}

function RuleCard({
  rule,
  type,
  index,
  count,
  summary,
  shop,
  waiting,
  checked,
  unread,
  disabled,
  onChange,
  onMove,
  onRemove,
}: {
  rule: Rule;
  type: RuleType | undefined;
  index: number;
  count: number;
  summary: string;
  shop: string | null;
  waiting: boolean;
  checked: boolean;
  /** The types could not be read. */
  unread: boolean;
  disabled?: boolean;
  onChange: (next: Rule) => void;
  onMove: (by: -1 | 1) => void;
  onRemove: () => void;
}) {
  const { reading } = usePage();
  const { words } = reading;
  const has = useRuleWords();
  const fields = fieldsOf(type);
  const problems = checked ? problemsOf(rule, type) : [];
  const refused = useRefusedRule(index);
  const set: Patch = (patch) => onChange({ ...rule, config: withKeys(rule.config ?? {}, patch) });
  const n = index + 1;
  return (
    <li
      data-rule={index}
      tabIndex={-1}
      className={cn(
        "rounded-panel flex flex-col gap-4 border p-4",
        checked && refused ? "border-danger" : "border-border",
      )}
    >
      <div className="flex flex-wrap items-start gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className="text-foreground-muted tabular-nums">
              {words("rule-number", { n })}
            </span>
            <RuleHeading rule={rule} type={type} />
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
      {type && fields ? (
        <>
          {has.has(`about.${rule.type}`) && (
            <p className="text-theme-xs text-foreground-muted">{words(`about.${rule.type}`)}</p>
          )}
          {takesCurrency(fields) && (
            <RuleCurrency
              rule={rule}
              fields={fields}
              shop={shop}
              disabled={disabled}
              onChange={onChange}
            />
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            {fields
              .filter((field) => controlOf(field) !== "currency")
              .map((field) => (
                <RuleInputField
                  key={field.key}
                  rule={rule}
                  type={type}
                  field={field}
                  set={set}
                  shop={shop}
                  waiting={waiting}
                  disabled={disabled}
                />
              ))}
          </div>
        </>
      ) : type ? (
        <RawConfig rule={rule} disabled={disabled} onChange={onChange} />
      ) : (
        <p className="text-theme-xs text-foreground-muted">
          {words(unread ? "sum.unread" : "about.module")}
        </p>
      )}
      {checked && refused && <p className="text-theme-sm text-danger-strong">{refused}</p>}
      {problems.length > 0 && (
        <ul className="text-theme-sm text-danger flex flex-col gap-1">
          {problems.map((problem, at) => (
            <li key={at}>
              {words(problem.key, {
                ...problem.values,
                field: problem.field
                  ? fieldName(rule.type, problem.field, problem.field.key, reading, has)
                  : "",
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
 * The types and their inputs are the server's: a module's come with it.
 */
export function RulesField({ value, onChange, disabled }: FieldControlProps<RuleList>) {
  const { reading } = usePage();
  const { words } = reading;
  const has = useRuleWords();
  const field = useFormField({ role: "group" });
  const labelId = useFormFieldLabelId();
  const rules = rulesOf(value);
  const described = useRuleTypes();
  const types = described.types ?? [];
  const { code: shop, loading: waiting } = useShopCurrency();
  const summaries = useRuleSummaries(rules);
  const quotes = useCarrierQuotes();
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
  const put = (next: Rule[]) => onChange({ rules: next, types });

  const move = (index: number, by: -1 | 1) => {
    const next = [...rules];
    [next[index], next[index + by]] = [next[index + by]!, next[index]!];
    put(next);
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
        {described.failed && (
          <p className="text-theme-sm text-foreground-muted">{words("rule-types-failed")}</p>
        )}
        {described.loading ? (
          <Skeleton className="h-24 w-full" />
        ) : rules.length === 0 ? (
          <p className="text-theme-sm text-foreground-muted">{words("no-rules-yet")}</p>
        ) : (
          <ol ref={list} className="flex flex-col gap-3">
            {rules.map((rule, index) => (
              <RuleCard
                key={index}
                rule={rule}
                type={typeOf(types, rule.type)}
                index={index}
                count={rules.length}
                summary={summaries[index]!}
                shop={shop}
                waiting={waiting}
                checked={checked}
                unread={described.failed}
                disabled={isDisabled}
                onChange={(next) => put(rules.map((one, at) => (at === index ? next : one)))}
                onMove={(by) => move(index, by)}
                onRemove={() => put(rules.filter((_, at) => at !== index))}
              />
            ))}
          </ol>
        )}
        {types.length > 0 && (
          <div className="flex flex-wrap items-end gap-3">
            <FormField label={words("rule-to-add")} className="min-w-0 flex-1">
              <NativeSelect
                value={adding}
                disabled={isDisabled}
                onChange={(event) => setAdding(event.target.value)}
              >
                <option value="" />
                {(["gate", "rate"] as const).map((kind) => (
                  <optgroup key={kind} label={words(`kind-${kind === "gate" ? "gate" : "price"}`)}>
                    {offeredTypes(types, kind, quotes).map((one) => (
                      <option key={one.type} value={one.type}>
                        {typeName(one, one.type, reading, has)}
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
                put([...rules, { type: adding, config: {} }]);
                setAdding("");
              }}
            >
              <Plus className="size-4" aria-hidden="true" />
              {words("add-rule")}
            </Button>
          </div>
        )}
      </FormFieldBoundary>
    </div>
  );
}

export function RegionsField({ value, onChange, disabled }: FieldControlProps<string[]>) {
  return <RegionPicker value={strings(value)} onChange={onChange} disabled={disabled} />;
}
