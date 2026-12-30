"use client";
import { ArrowDown, ArrowUp, Plus, X } from "lucide-react";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { ComboboxFetcher, ComboboxOption } from "@/components/ui/combobox";
import { DatePicker } from "@/components/ui/date-picker";
import { FieldSet } from "@/components/ui/field-set";
import {
  FormField,
  FormFieldBoundary,
  useFormField,
  useFormFieldLabelId,
} from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { NumberInput } from "@/components/ui/number-input";
import { ReferencePicker } from "@/components/ui/reference-picker";
import { SkeletonText } from "@/components/ui/skeleton";
import { TimePicker } from "@/components/ui/time-picker";
import {
  clockIn,
  currencyName,
  formatDateTime,
  formatList,
  formatMoney,
  formatNumber,
  formatPercent,
  isoDayIn,
} from "@/lib/format";
import { useRefusedInside } from "@/lib/forms/refused-inside";
import type { FieldControlProps } from "@/lib/forms/registry";
import { ReadFailure } from "@/lib/pages/blocks";
import { instantOf } from "@/lib/instant";
import { Note } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";

import {
  blankRow,
  humanised,
  modelOf,
  offeredTypes,
  placeOf,
  problemsOf,
  refusedProblems,
  rowSettings,
  rowsOf,
  typeOf,
  withSetting,
  type Problem,
  type RuleRow,
  type RulesModel,
  type RuleType,
  type Setting,
} from "./rules";
import {
  usePickedNamesOf,
  usePickSources,
  useRuleTypes,
  useShopCurrency,
  type Currency,
  type PickSource,
  type RefersTo,
} from "./sources";
import { summaryOf, valueText, type Saying } from "./summary";

/** Amounts in the shop's currency: as a person types them, and as the server keeps them. */
export interface Money {
  currency: Currency | null;
  /** What the number field shows beside the figure. */
  unit: string | undefined;
  toMajor: (minor: number | null) => number | null;
  toMinor: (major: number | null) => number | null;
  say: (minor: number) => string;
}

export function useMoney(currency: Currency | null): Money {
  const { reading } = usePage();
  const tPages = useTranslations("pages");
  const exponent = currency?.minorUnit ?? 0;
  const code = currency?.code ?? "";
  const toman = code.toUpperCase() === "IRT" ? tPages("toman") : undefined;
  return {
    currency,
    unit: currency ? (toman ?? currency.symbol) : undefined,
    toMajor: (minor) => (minor === null ? null : minor / 10 ** exponent),
    toMinor: (major) => (major === null ? null : Math.round(Number(`${major}e${exponent}`))),
    say: (minor) =>
      currency
        ? formatMoney(minor, code, reading.locale, { minor: true, exponent, word: toman })
        : reading.words("rules.summary.minor", {
            amount: formatNumber(minor, { locale: reading.locale }),
          }),
  };
}

const TYPE_KEY = "coupon.rule_type.";
const SETTING_KEY = "coupon.rule_setting.";

/**
 * The words of the rule types. The server names each by a key of its own
 * catalogue and sends no words, so the panel says the ones it knows and a
 * type of a module it has never heard of by its code, made readable.
 */
export function useRuleWords() {
  const t = useTranslations("screens.coupons");
  const flat = (key: string, prefix: string) =>
    key.startsWith(prefix) ? key.slice(prefix.length).replaceAll(".", "-") : null;
  const known = (key: string | null) => (key !== null && t.has(key) ? t(key) : null);
  const settingKey = (setting: Setting) => flat(setting.labelKey, SETTING_KEY);
  return {
    label: (type: RuleType) =>
      known(
        type.labelKey === `${TYPE_KEY}${type.type}` ? `words.rules.types.${type.type}` : null,
      ) ?? humanised(type.type),
    help: (type: RuleType) =>
      known(
        type.descriptionKey === `${TYPE_KEY}${type.type}.description`
          ? `words.rules.help.${type.type}`
          : null,
      ),
    setting: (setting: Setting) => {
      const key = settingKey(setting);
      return known(key && `words.rules.settings.${key}`) ?? humanised(setting.name);
    },
    option: (setting: Setting, value: string) => {
      const key = settingKey(setting);
      return known(key && `words.rules.options.${key}-${value}`) ?? humanised(value);
    },
  };
}
export type RuleWords = ReturnType<typeof useRuleWords>;

/** The words a summary is said with, on this page. */
export function useSaying(money: Money, names: Record<string, string>, words: RuleWords): Saying {
  const { t, reading } = usePage();
  const { locale } = reading;
  return {
    say: (key, values) => t(`words.rules.summary.${key}`, values),
    list: (items) => formatList(items, { locale }),
    money: money.say,
    percent: (whole) => formatPercent(whole / 100, { locale }),
    number: (value) => formatNumber(value, { locale }),
    instant: (iso) => formatDateTime(iso, { locale }),
    label: words.label,
    setting: words.setting,
    option: words.option,
    names: (refersTo, ids) => {
      const all = ids.map((id) => names[`${refersTo}:${id}`]);
      return all.every((name): name is string => typeof name === "string") ? all : null;
    },
  };
}

/** A day and a time on the panel's clock, as one instant. */
export function DayAndTime({
  value,
  onChange,
  disabled,
  timeLabel,
}: {
  value: string | null;
  onChange: (next: string | null) => void;
  disabled?: boolean;
  timeLabel: string;
}) {
  const at = value ? new Date(value) : null;
  const day = at ? isoDayIn(at) : null;
  const clock = at ? clockIn(at) : null;
  const time = clock
    ? `${String(clock.hour).padStart(2, "0")}:${String(clock.minute).padStart(2, "0")}`
    : null;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="min-w-0 flex-1">
        <DatePicker
          value={day}
          disabled={disabled}
          onValueChange={(next) => onChange(next ? instantOf(next, time ?? "00:00") : null)}
        />
      </div>
      {day && (
        <TimePicker
          aria-label={timeLabel}
          value={time}
          disabled={disabled}
          onValueChange={(next) => onChange(instantOf(day, next ?? "00:00"))}
        />
      )}
    </div>
  );
}

/** Ids picked from one of the panel's own lists, by searching it. */
export function PickList({
  refersTo,
  value,
  multiple,
  source,
  names,
  learn,
  onChange,
  disabled,
}: {
  refersTo: RefersTo;
  value: unknown;
  multiple: boolean;
  source: PickSource;
  names: Record<string, string>;
  learn: (refersTo: RefersTo, options: readonly ComboboxOption[]) => void;
  onChange: (next: unknown) => void;
  disabled?: boolean;
}) {
  const fetcher = React.useCallback<ComboboxFetcher>(
    async ({ query, limit, signal }) => {
      const found = await source.search(query.trim(), limit, signal);
      learn(refersTo, found);
      return found;
    },
    [source, learn, refersTo],
  );
  const ids =
    typeof value === "string" && value
      ? [value]
      : Array.isArray(value)
        ? value.filter((one): one is string => typeof one === "string")
        : [];
  const selected = ids.map((id) => ({ value: id, label: names[`${refersTo}:${id}`] ?? id }));
  return multiple ? (
    <ReferencePicker
      multiple
      fetcher={fetcher}
      selected={selected}
      value={ids}
      disabled={disabled}
      onValueChange={onChange}
    />
  ) : (
    <ReferencePicker
      fetcher={fetcher}
      selected={selected}
      value={ids[0] ?? null}
      disabled={disabled}
      onValueChange={onChange}
    />
  );
}

interface Tools {
  money: Money;
  words: RuleWords;
  saying: Saying;
  sources: Record<RefersTo, PickSource>;
  names: Record<string, string>;
  learn: (refersTo: RefersTo, options: readonly ComboboxOption[]) => void;
  disabled?: boolean;
}

/** What a problem says, in the field's own words. */
function useProblemText(money: Money) {
  const { t } = usePage();
  return (problem: Problem | undefined, setting?: Setting) => {
    if (!problem) return null;
    if (problem.said) return problem.said;
    const minor = setting?.unit === "minor";
    const values = Object.fromEntries(
      Object.entries(problem.values ?? {}).map(([name, n]) => [
        name,
        minor ? money.say(n) : String(n),
      ]),
    );
    return t(`words.rules.problems.${problem.key}`, values);
  };
}

/** One setting, drawn as the control its kind and unit call for. */
function SettingControl({
  setting,
  value,
  onChange,
  tools,
  error,
  problems = [],
  at = "",
}: {
  setting: Setting;
  value: unknown;
  onChange: (next: unknown) => void;
  tools: Tools;
  error: string | null;
  /** For a setting of rows: the problems of the whole field, and where this one is. */
  problems?: readonly Problem[];
  at?: string;
}) {
  const { t } = usePage();
  const { money, words, disabled } = tools;
  const label = words.setting(setting);
  const number = typeof value === "number" ? value : null;
  const field = (control: React.ReactNode, description?: string) => (
    <FormField
      label={label}
      required={setting.required}
      description={description ?? (setting.required ? undefined : t("words.rules.value.optional"))}
      error={error}
    >
      {control}
    </FormField>
  );

  if (setting.refersTo && (setting.kind === "list" || setting.kind === "text"))
    return field(
      <PickList
        refersTo={setting.refersTo}
        value={value}
        multiple={setting.kind === "list"}
        source={tools.sources[setting.refersTo]}
        names={tools.names}
        learn={tools.learn}
        disabled={disabled}
        onChange={onChange}
      />,
    );

  switch (setting.kind) {
    case "number":
      if (setting.unit === "minor")
        return field(
          <NumberInput
            value={money.toMajor(number)}
            onChange={(next) => onChange(money.toMinor(next))}
            min={setting.min === undefined ? undefined : (money.toMajor(setting.min) ?? undefined)}
            controls={false}
            words
            unit={money.unit}
            disabled={disabled || !money.currency}
          />,
        );
      return field(
        <NumberInput
          value={number}
          onChange={(next) => onChange(next)}
          min={setting.min}
          max={setting.max}
          controls={setting.unit !== "percent"}
          unit={setting.unit === "percent" ? t("words.rules.unit.percent") : undefined}
          disabled={disabled}
        />,
      );
    case "select":
      return field(
        <NativeSelect
          value={typeof value === "string" ? value : ""}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
        >
          <option value="">
            {setting.required ? t("words.rules.what.choose") : t("words.rules.value.none")}
          </option>
          {(setting.options ?? []).map((option) => (
            <option key={option} value={option}>
              {words.option(setting, option)}
            </option>
          ))}
        </NativeSelect>,
      );
    case "text":
      if (setting.unit === "datetime")
        return field(
          <DayAndTime
            value={typeof value === "string" ? value : null}
            onChange={onChange}
            disabled={disabled}
            timeLabel={t("words.rules.value.time", { label })}
          />,
        );
      return field(
        <Input
          value={typeof value === "string" ? value : ""}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
        />,
      );
    case "rows":
      return (
        <RowsControl
          setting={setting}
          value={value}
          onChange={onChange}
          tools={tools}
          problems={problems}
          at={at}
          error={error}
        />
      );
    case "list":
      // A list of free values, which no control here draws: it is kept as it came.
      return field(
        <p className="text-theme-sm text-foreground-muted">
          {valueText(setting, value, tools.saying) ?? t("words.rules.value.empty")}
        </p>,
        t("words.rules.value.not-drawn"),
      );
  }
}

/** A setting made of rows, each with the settings the type gives one row. */
function RowsControl({
  setting,
  value,
  onChange,
  tools,
  problems,
  at,
  error,
}: {
  setting: Setting;
  value: unknown;
  onChange: (next: unknown) => void;
  tools: Tools;
  problems: readonly Problem[];
  at: string;
  /** What is wrong with the rows as a whole, such as there being none. */
  error: string | null;
}) {
  const { t } = usePage();
  const rows = rowsOf(value);
  const inner = rowSettings(setting);
  const label = tools.words.setting(setting);
  const problemText = useProblemText(tools.money);
  const set = (n: number, name: string, next: unknown) =>
    onChange(rows.map((one, i) => (i === n ? withSetting(one, name, next) : one)));
  return (
    <FieldSet legend={label}>
      {error && <p className="text-danger-strong leading-prose text-xs">{error}</p>}
      {rows.length === 0 ? (
        <p className="text-theme-sm text-foreground-subtle">{t("words.rules.value.no-rows")}</p>
      ) : (
        <ol className="flex flex-col gap-3">
          {rows.map((one, n) => (
            <li key={n} className="border-border rounded-panel flex flex-col gap-3 border p-3">
              <div className="flex items-center gap-2">
                <span className="text-theme-sm text-foreground flex-1 font-medium">
                  {t("words.rules.value.row", { n: n + 1 })}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={t("words.rules.value.remove-row", { n: n + 1 })}
                  disabled={tools.disabled}
                  onClick={() => onChange(rows.filter((_, i) => i !== n))}
                >
                  <X className="size-4" aria-hidden="true" />
                </Button>
              </div>
              {inner.map((part) => (
                <SettingControl
                  key={part.name}
                  setting={part}
                  value={one[part.name]}
                  onChange={(next) => set(n, part.name, next)}
                  tools={tools}
                  error={problemText(
                    problems.find((one) => one.at === `${at}.${n}.${part.name}`),
                    part,
                  )}
                />
              ))}
            </li>
          ))}
        </ol>
      )}
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="self-start"
        disabled={tools.disabled}
        onClick={() => onChange([...rows, {}])}
      >
        <Plus className="size-4" aria-hidden="true" />
        {t("words.rules.value.add-row")}
      </Button>
    </FieldSet>
  );
}

/**
 * The form's parts, in the design's order: who may use a code and when, what the
 * cart must hold, and what it takes off. The server says only whether a rule is a
 * condition or a discount; which conditions are about the cart is the panel's
 * grouping, and a condition of a type it does not know is about the buyer.
 */
type Part = "who" | "cart" | "effect";
const CART: ReadonlySet<string> = new Set(["SCOPE", "MIN_TOTAL", "MIN_ITEMS", "CURRENCY"]);

function partOf(row: RuleRow, types: readonly RuleType[]): Part | "kept" {
  const place = placeOf(row, types);
  if (place !== "gate") return place;
  return (row.type === "" ? row.group === "cart" : CART.has(row.type)) ? "cart" : "who";
}

interface RowProps {
  row: RuleRow;
  side: "gate" | "effect";
  part: Part;
  index: number;
  count: number;
  offered: readonly RuleType[];
  type: RuleType | undefined;
  problems: readonly Problem[];
  tools: Tools;
  onChange: (next: RuleRow) => void;
  onRemove: () => void;
  onMove: (by: -1 | 1) => void;
}

const WORDS = { who: "conditions", cart: "cart", effect: "effects" } as const;

function RuleRowView({
  row,
  side,
  part: where,
  index,
  count,
  offered,
  type,
  problems,
  tools,
  onChange,
  onRemove,
  onMove,
}: RowProps) {
  const { t } = usePage();
  const n = index + 1;
  const part = WORDS[where];
  const word = (key: string, values?: Record<string, string | number>) =>
    t(`words.rules.${part}.${key}`, values);
  const problemText = useProblemText(tools.money);
  const problemAt = (at: string) => problems.find((one) => one.at === at);
  const help = type ? tools.words.help(type) : null;
  return (
    <li className="border-border rounded-panel flex flex-col gap-3 border p-3">
      <div className="flex items-center gap-2">
        <span className="text-theme-sm text-foreground font-medium">{word("item", { n })}</span>
        <span className="flex-1" />
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={word("move-up", { n })}
          disabled={tools.disabled || index === 0}
          onClick={() => onMove(-1)}
        >
          <ArrowUp className="size-4" aria-hidden="true" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={word("move-down", { n })}
          disabled={tools.disabled || index === count - 1}
          onClick={() => onMove(1)}
        >
          <ArrowDown className="size-4" aria-hidden="true" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={word("remove", { n })}
          disabled={tools.disabled}
          onClick={onRemove}
        >
          <X className="size-4" aria-hidden="true" />
        </Button>
      </div>
      <FormField
        label={word("what")}
        description={help ?? undefined}
        error={problemText(problemAt(row.id))}
        required
      >
        <NativeSelect
          value={row.type}
          disabled={tools.disabled}
          onChange={(event) =>
            // A row of another type is a new rule: nothing of the old one is kept.
            onChange({ ...blankRow(side, event.target.value), id: row.id, group: row.group })
          }
        >
          <option value="">{t("words.rules.what.choose")}</option>
          {offered.map((one) => (
            <option key={one.type} value={one.type}>
              {tools.words.label(one)}
            </option>
          ))}
        </NativeSelect>
      </FormField>
      {type?.settings.map((setting) => (
        <SettingControl
          key={setting.name}
          setting={setting}
          value={row.config[setting.name]}
          tools={tools}
          problems={problems}
          at={`${row.id}.${setting.name}`}
          error={problemText(problemAt(`${row.id}.${setting.name}`), setting)}
          onChange={(next) =>
            onChange({
              ...row,
              config: withSetting(row.config, setting.name, next),
              touched: true,
            })
          }
        />
      ))}
    </li>
  );
}

/** The rules the field keeps without drawing a control for them. */
export function KeptRules({
  rows,
  types,
  words,
}: {
  rows: readonly RuleRow[];
  types: readonly RuleType[];
  words: RuleWords;
}) {
  const { t } = usePage();
  if (rows.length === 0) return null;
  const legacy = rows.some((row) => typeOf(types, row.type)?.legacy);
  return (
    <Note tone="info">
      <span className="flex flex-col gap-2">
        <span>{t("words.rules.kept.note", { count: rows.length })}</span>
        {legacy && <span>{t("words.rules.kept.legacy")}</span>}
        <span className="flex flex-wrap gap-2">
          {rows.map((row) => {
            const type = typeOf(types, row.type);
            return (
              <span
                key={row.id}
                className="bg-surface-raised text-foreground rounded-item px-2 py-0.5"
              >
                {type ? words.label(type) : <code dir="ltr">{row.type}</code>}
              </span>
            );
          })}
        </span>
      </span>
    </Note>
  );
}

export function RulesField({ field, value, onChange, disabled }: FieldControlProps<RulesModel>) {
  const { t, reading } = usePage();
  const group = useFormField({ role: "group" });
  const labelId = useFormFieldLabelId();
  const model = modelOf(value);
  const locked = field.config?.locked === true || field.readOnly === true;
  // Said beside each part once the form has asked for the field to be checked.
  const told = group["aria-invalid"] === true;
  const described = useRuleTypes();
  const types = described.types ?? [];
  const inside = useRefusedInside(field.key);
  const own = told ? problemsOf({ ...model, types }) : [];
  // The server's word stands until the form is sent again, or its own check finds something.
  const problems = own.length > 0 ? own : refusedProblems(model, inside);
  const shop = useShopCurrency();
  const money = useMoney(shop.currency);
  const words = useRuleWords();
  const sources = usePickSources();
  const [learnt, setLearnt] = React.useState<Record<string, string>>({});
  const learn = React.useCallback((refersTo: RefersTo, options: readonly ComboboxOption[]) => {
    setLearnt((known) => {
      const missing = options.filter((one) => known[`${refersTo}:${one.value}`] !== one.label);
      if (missing.length === 0) return known;
      const next = { ...known };
      for (const one of missing) next[`${refersTo}:${one.value}`] = one.label;
      return next;
    });
  }, []);
  const read = usePickedNamesOf(sources, model.rows, types);
  const names = { ...read, ...learnt };
  const saying = useSaying(money, names, words);
  const tools: Tools = { money, words, saying, sources, names, learn, disabled };

  const setRows = (rows: RuleRow[]) => onChange({ ...model, rows, dirty: true, types });
  const { rows } = model;
  const kept = rows.filter((row) => placeOf(row, types) === "kept");

  const side = (where: Part) => {
    const which = where === "effect" ? "effect" : "gate";
    const offered = offeredTypes(types, which).filter(
      (one) => where === "effect" || (where === "cart") === CART.has(one.type),
    );
    const mine = rows.flatMap((row, at) => (partOf(row, types) === where ? [at] : []));
    const part = WORDS[where];
    return (
      <FieldSet
        legend={t(`words.rules.${part}.legend`)}
        description={t(`words.rules.${part}.description`)}
      >
        {mine.length === 0 ? (
          <p className="text-theme-sm text-foreground-subtle">{t(`words.rules.${part}.empty`)}</p>
        ) : (
          <ol className="flex flex-col gap-3">
            {mine.map((at, index) => {
              const row = rows[at]!;
              return (
                <RuleRowView
                  key={row.id}
                  row={row}
                  side={which}
                  part={where}
                  index={index}
                  count={mine.length}
                  offered={offered}
                  type={typeOf(types, row.type)}
                  problems={problems}
                  tools={tools}
                  onChange={(next) => setRows(rows.map((one, i) => (i === at ? next : one)))}
                  onRemove={() => setRows(rows.filter((_, i) => i !== at))}
                  onMove={(by) => {
                    // A row swaps places with its neighbour in the same part.
                    const other = mine[index + by]!;
                    const moved = [...rows];
                    [moved[at], moved[other]] = [moved[other]!, moved[at]!];
                    setRows(moved);
                  }}
                />
              );
            })}
          </ol>
        )}
        {offered.length === 0 ? (
          <p className="text-theme-sm text-foreground-subtle">{t("words.rules.no-types")}</p>
        ) : (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="self-start"
            disabled={disabled}
            onClick={() =>
              setRows([
                ...rows,
                { ...blankRow(which), ...(where === "cart" ? { group: "cart" as const } : {}) },
              ])
            }
          >
            <Plus className="size-4" aria-hidden="true" />
            {t(`words.rules.${part}.add`)}
          </Button>
        )}
      </FieldSet>
    );
  };

  const ready = !described.loading && !shop.loading && !described.error;

  return (
    <div
      id={group.id}
      role="group"
      aria-labelledby={labelId}
      aria-describedby={group["aria-describedby"]}
      className="flex w-full min-w-0 flex-col gap-5"
    >
      <FormFieldBoundary>
        {/* A governed code's own rules decide nothing, so they are not said as if they did. */}
        {!locked && ready && (
          <Card tone="info">
            <CardContent>
              <p className="text-theme-xs text-foreground-muted">
                {t("words.rules.summary.title")}
              </p>
              <p className="text-theme-sm text-foreground leading-prose" aria-live="polite">
                {summaryOf(model, types, saying)}
              </p>
            </CardContent>
          </Card>
        )}
        {locked ? (
          <Note tone="warning">{t("words.rules.governed")}</Note>
        ) : described.error ? (
          <ReadFailure error={described.error} onRetry={described.retry} />
        ) : !ready ? (
          <SkeletonText lines={4} />
        ) : (
          <>
            {shop.failed ? (
              <Note tone="warning">{t("words.rules.no-currency")}</Note>
            ) : (
              shop.currency && (
                <p className="text-theme-sm text-foreground-muted">
                  {t("words.rules.money-note", {
                    currency: currencyName(shop.currency.code, shop.currency.name, reading),
                  })}
                </p>
              )
            )}
            {side("who")}
            {side("cart")}
            {side("effect")}
          </>
        )}
        {ready && <KeptRules rows={kept} types={types} words={words} />}
      </FormFieldBoundary>
    </div>
  );
}
