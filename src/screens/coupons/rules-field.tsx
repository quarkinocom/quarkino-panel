"use client";
import { ArrowDown, ArrowUp, Plus, X } from "lucide-react";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { ComboboxFetcher, ComboboxOption } from "@/components/ui/combobox";
import { DatePicker } from "@/components/ui/date-picker";
import { FieldRow, FieldSet } from "@/components/ui/field-set";
import {
  FormField,
  FormFieldBoundary,
  useFormField,
  useFormFieldLabelId,
} from "@/components/ui/form-field";
import { NativeSelect } from "@/components/ui/native-select";
import { NumberInput } from "@/components/ui/number-input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { ReferencePicker } from "@/components/ui/reference-picker";
import { SkeletonText } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { TimePicker } from "@/components/ui/time-picker";
import {
  clockIn,
  formatDateTime,
  formatList,
  formatMoney,
  formatNumber,
  formatPercent,
  isoDayIn,
} from "@/lib/format";
import { registerField, type FieldControlProps } from "@/lib/forms/registry";
import { instantOf } from "@/lib/pages/fields";
import { Note } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";

import {
  blankCondition,
  modelOf,
  problemsOf,
  SHAPES,
  WHATS,
  type Condition,
  type Discount,
  type DiscountKind,
  type Problem,
  type Rule,
  type RulesModel,
  type What,
} from "./rules";
import {
  usePickedNamesOf,
  usePickSources,
  useShopCurrency,
  type Currency,
  type PickSource,
  type PickWhat,
} from "./sources";
import { summaryOf, type Saying } from "./summary";

export const COUPON_RULES = "COUPON_RULES";

/** The rule types the field names in words when it keeps them. Any other is shown by its code. */
const NAMED_KEPT = new Set([
  "AUDIENCE",
  "BUY_X_GET_Y",
  "COUNTRY",
  "CUSTOMER_ALLOWLIST",
  "GIFT_WITH_PURCHASE",
  "TIERED",
  "SCOPE",
  "CUSTOMER_GROUP",
  "VIP_ONLY",
  "USAGE_LIMIT",
  "PERCENTAGE",
  "FIXED",
  "CAP",
  "FREE_SHIPPING",
]);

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

/** The words a summary is said with, on this page. */
export function useSaying(money: Money, names: Saying["names"]): Saying {
  const { t, reading } = usePage();
  const { locale } = reading;
  return {
    say: (key, values) => t(`words.rules.summary.${key}`, values),
    list: (items) => formatList(items, { locale }),
    money: money.say,
    percent: (whole) => formatPercent(whole / 100, { locale }),
    instant: (iso) => formatDateTime(iso, { locale }),
    names,
  };
}

/** A day and a time on the panel's clock, as one instant. */
function DayAndTime({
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

/** A list picked from one of the panel's own lists, by searching it. */
function PickList({
  what,
  ids,
  source,
  names,
  learn,
  onChange,
  disabled,
}: {
  what: PickWhat;
  ids: string[];
  source: PickSource;
  names: Record<string, string>;
  learn: (what: PickWhat, options: readonly ComboboxOption[]) => void;
  onChange: (ids: string[]) => void;
  disabled?: boolean;
}) {
  const fetcher = React.useCallback<ComboboxFetcher>(
    async ({ query, limit, signal }) => {
      const found = await source.search(query.trim(), limit, signal);
      learn(what, found);
      return found;
    },
    [source, learn, what],
  );
  const selected = ids.map((id) => ({ value: id, label: names[`${what}:${id}`] ?? id }));
  return (
    <ReferencePicker
      multiple
      fetcher={fetcher}
      selected={selected}
      value={ids}
      disabled={disabled}
      onValueChange={onChange}
    />
  );
}

interface RowProps {
  condition: Condition;
  index: number;
  count: number;
  problem: string | null;
  money: Money;
  sources: Record<PickWhat, PickSource>;
  names: Record<string, string>;
  learn: (what: PickWhat, options: readonly ComboboxOption[]) => void;
  disabled?: boolean;
  onChange: (next: Condition) => void;
  onRemove: () => void;
  onMove: (by: -1 | 1) => void;
}

function ConditionRow({
  condition,
  index,
  count,
  problem,
  money,
  sources,
  names,
  learn,
  disabled,
  onChange,
  onRemove,
  onMove,
}: RowProps) {
  const { t } = usePage();
  const n = index + 1;
  const shape = condition.what ? SHAPES[condition.what] : null;
  const set = (more: Partial<Condition>) => onChange({ ...condition, ...more });
  const word = (key: string, values?: Record<string, string | number>) =>
    t(`words.rules.${key}`, values);

  const value = (() => {
    if (!shape || !condition.what) return null;
    const what = condition.what;
    switch (shape.value) {
      case "money":
        return (
          <FormField label={word("value.subtotal")} error={problem} required>
            <NumberInput
              value={money.toMajor(condition.amount)}
              onChange={(next) => set({ amount: money.toMinor(next) })}
              min={0}
              controls={false}
              words
              unit={money.unit}
              disabled={disabled || !money.currency}
            />
          </FormField>
        );
      case "count":
        return (
          <FormField label={word("value.items")} error={problem} required>
            <NumberInput
              value={condition.count}
              onChange={(next) => set({ count: next })}
              min={1}
              unit={word("unit.items")}
              disabled={disabled}
            />
          </FormField>
        );
      case "dates":
        return (
          <FieldRow>
            <FormField label={word("value.starts")} description={word("value.optional")}>
              <DayAndTime
                value={condition.startsAt}
                onChange={(next) => set({ startsAt: next })}
                disabled={disabled}
                timeLabel={word("value.starts-time")}
              />
            </FormField>
            <FormField
              label={word("value.ends")}
              description={word("value.optional")}
              error={problem}
            >
              <DayAndTime
                value={condition.endsAt}
                onChange={(next) => set({ endsAt: next })}
                disabled={disabled}
                timeLabel={word("value.ends-time")}
              />
            </FormField>
          </FieldRow>
        );
      case "uses":
        return (
          <FieldRow>
            <FormField label={word("value.uses-total")} description={word("value.optional")}>
              <NumberInput
                value={condition.maxTotal}
                onChange={(next) => set({ maxTotal: next })}
                min={1}
                unit={word("unit.times")}
                disabled={disabled}
              />
            </FormField>
            <FormField
              label={word("value.uses-customer")}
              description={word("value.optional")}
              error={problem}
            >
              <NumberInput
                value={condition.maxPerCustomer}
                onChange={(next) => set({ maxPerCustomer: next })}
                min={1}
                unit={word("unit.times")}
                disabled={disabled}
              />
            </FormField>
          </FieldRow>
        );
      case "pick": {
        const pickWhat = what as PickWhat;
        return (
          <FieldRow>
            {shape.keys?.["not-in"] && (
              <FormField label={word("how.label")}>
                <NativeSelect
                  value={condition.pick}
                  disabled={disabled}
                  onChange={(event) =>
                    set({ pick: event.target.value === "not-in" ? "not-in" : "in" })
                  }
                >
                  <option value="in">{word(`how.${what}.in`)}</option>
                  <option value="not-in">{word(`how.${what}.not-in`)}</option>
                </NativeSelect>
              </FormField>
            )}
            <FormField label={word(`value.${what}`)} error={problem} required>
              <PickList
                what={pickWhat}
                ids={condition.ids}
                source={sources[pickWhat]}
                names={names}
                learn={learn}
                disabled={disabled}
                onChange={(ids) => set({ ids })}
              />
            </FormField>
          </FieldRow>
        );
      }
      case "none":
        return <p className="text-theme-sm text-foreground-muted">{word(`plain.${what}`)}</p>;
    }
  })();

  return (
    <li className="border-border rounded-panel flex flex-col gap-3 border p-3">
      <div className="flex items-center gap-2">
        <span className="text-theme-sm text-foreground font-medium">
          {word("condition", { n })}
        </span>
        <span className="flex-1" />
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={word("move-up", { n })}
          disabled={disabled || index === 0}
          onClick={() => onMove(-1)}
        >
          <ArrowUp className="size-4" aria-hidden="true" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={word("move-down", { n })}
          disabled={disabled || index === count - 1}
          onClick={() => onMove(1)}
        >
          <ArrowDown className="size-4" aria-hidden="true" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={word("remove", { n })}
          disabled={disabled}
          onClick={onRemove}
        >
          <X className="size-4" aria-hidden="true" />
        </Button>
      </div>
      <FormField label={word("what.label")} error={condition.what ? null : problem} required>
        <NativeSelect
          value={condition.what}
          disabled={disabled}
          onChange={(event) => {
            const what = event.target.value as What | "";
            // A row that checks something else is a new rule: nothing of the old one is kept.
            onChange({ ...blankCondition(what), id: condition.id });
          }}
        >
          <option value="">{word("what.choose")}</option>
          {WHATS.map((what) => (
            <option key={what} value={what}>
              {word(`what.${what}`)}
            </option>
          ))}
        </NativeSelect>
      </FormField>
      {value}
    </li>
  );
}

function DiscountPart({
  discount,
  problems,
  money,
  disabled,
  onChange,
}: {
  discount: Discount;
  problems: readonly Problem[];
  money: Money;
  disabled?: boolean;
  onChange: (next: Discount) => void;
}) {
  const { t } = usePage();
  const word = (key: string) => t(`words.rules.${key}`);
  const set = (more: Partial<Discount>) => onChange({ ...discount, ...more });
  const problemAt = (at: string) => {
    const found = problems.find((one) => one.at === at);
    return found ? word(`problems.${found.key}`) : null;
  };
  return (
    <FieldSet legend={word("discount.legend")} description={word("discount.description")}>
      <FormField label={word("discount.kind")}>
        <RadioGroup
          value={discount.kind}
          orientation="vertical"
          disabled={disabled}
          onValueChange={(next) => set({ kind: next as DiscountKind })}
        >
          {(["percent", "fixed", "none"] as const).map((kind) => (
            <label key={kind} className="flex items-center gap-2">
              <RadioGroupItem value={kind} />
              <span className="text-theme-sm text-foreground">{word(`discount.${kind}`)}</span>
            </label>
          ))}
        </RadioGroup>
      </FormField>
      {discount.kind === "percent" && (
        <FormField label={word("discount.percent-value")} error={problemAt("discount")} required>
          <NumberInput
            value={discount.percent}
            onChange={(next) => set({ percent: next })}
            min={1}
            max={100}
            controls={false}
            unit={word("unit.percent")}
            disabled={disabled}
          />
        </FormField>
      )}
      {discount.kind === "fixed" && (
        <FormField label={word("discount.fixed-value")} error={problemAt("discount")} required>
          <NumberInput
            value={money.toMajor(discount.amount)}
            onChange={(next) => set({ amount: money.toMinor(next) })}
            min={0}
            controls={false}
            words
            unit={money.unit}
            disabled={disabled || !money.currency}
          />
        </FormField>
      )}
      {(discount.kind !== "none" || discount.cap !== null) && (
        <FormField
          label={word("discount.cap")}
          description={word("discount.cap-help")}
          error={problemAt("cap")}
        >
          <NumberInput
            value={money.toMajor(discount.cap)}
            onChange={(next) => set({ cap: money.toMinor(next) })}
            min={0}
            controls={false}
            words
            unit={money.unit}
            disabled={disabled || !money.currency}
          />
        </FormField>
      )}
      <FormField
        label={word("discount.free-shipping")}
        description={word("discount.free-shipping-help")}
        orientation="horizontal"
      >
        <Switch
          checked={discount.freeShipping}
          disabled={disabled}
          onCheckedChange={(checked) => set({ freeShipping: checked })}
        />
      </FormField>
    </FieldSet>
  );
}

/** The rules the field keeps without drawing a control for them. */
export function KeptRules({ rules }: { rules: readonly Rule[] }) {
  const { t } = usePage();
  if (rules.length === 0) return null;
  return (
    <Note tone="info">
      <span className="flex flex-col gap-2">
        <span>{t("words.rules.kept.note", { count: rules.length })}</span>
        <span className="flex flex-wrap gap-2">
          {rules.map((rule, index) => (
            <span
              key={index}
              className="bg-surface-raised text-foreground rounded-item px-2 py-0.5"
            >
              {NAMED_KEPT.has(rule.type) ? (
                t(`words.rules.kept.types.${rule.type}`)
              ) : (
                <code dir="ltr">{rule.type}</code>
              )}
            </span>
          ))}
        </span>
      </span>
    </Note>
  );
}

function RulesField({ field, value, onChange, disabled }: FieldControlProps<RulesModel>) {
  const { t } = usePage();
  const group = useFormField({ role: "group" });
  const labelId = useFormFieldLabelId();
  const model = modelOf(value);
  const locked = field.config?.locked === true || field.readOnly === true;
  // Said beside each part once the form has asked for the field to be checked.
  const told = group["aria-invalid"] === true;
  const problems = told ? problemsOf(model) : [];
  const { currency, loading, failed } = useShopCurrency();
  const money = useMoney(currency);
  const sources = usePickSources();
  const [names, setNames] = React.useState<Record<string, string>>({});
  const learn = React.useCallback((what: PickWhat, options: readonly ComboboxOption[]) => {
    setNames((known) => {
      const missing = options.filter((one) => known[`${what}:${one.value}`] !== one.label);
      if (missing.length === 0) return known;
      const next = { ...known };
      for (const one of missing) next[`${what}:${one.value}`] = one.label;
      return next;
    });
  }, []);
  const read = usePickedNamesOf(sources, model.conditions);
  const known = { ...read, ...names };
  const saying = useSaying(money, (condition) => {
    const all = condition.ids.map((id) => known[`${condition.what}:${id}`]);
    return all.every((name): name is string => typeof name === "string") ? all : null;
  });

  const change = (next: Partial<RulesModel>) => onChange({ ...model, ...next, dirty: true });
  const setConditions = (conditions: Condition[]) => change({ conditions });
  const { conditions } = model;
  const problemOf = (at: string) => {
    const found = problems.find((one) => one.at === at);
    return found ? t(`words.rules.problems.${found.key}`) : null;
  };
  const summary = summaryOf(model, saying);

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
        {!locked && (
          <Card tone="info">
            <CardContent>
              <p className="text-theme-xs text-foreground-muted">
                {t("words.rules.summary.title")}
              </p>
              <p className="text-theme-sm text-foreground leading-prose" aria-live="polite">
                {summary}
              </p>
            </CardContent>
          </Card>
        )}
        {locked ? (
          <Note tone="warning">{t("words.rules.governed")}</Note>
        ) : loading ? (
          <SkeletonText lines={4} />
        ) : (
          <>
            {failed && <Note tone="warning">{t("words.rules.no-currency")}</Note>}
            <FieldSet
              legend={t("words.rules.conditions.legend")}
              description={t("words.rules.conditions.description")}
            >
              {conditions.length === 0 ? (
                <p className="text-theme-sm text-foreground-subtle">
                  {t("words.rules.conditions.empty")}
                </p>
              ) : (
                <ol className="flex flex-col gap-3">
                  {conditions.map((condition, index) => (
                    <ConditionRow
                      key={condition.id}
                      condition={condition}
                      index={index}
                      count={conditions.length}
                      problem={problemOf(condition.id)}
                      money={money}
                      sources={sources}
                      names={known}
                      learn={learn}
                      disabled={disabled}
                      onChange={(next) =>
                        setConditions(conditions.map((one, at) => (at === index ? next : one)))
                      }
                      onRemove={() => setConditions(conditions.filter((_, at) => at !== index))}
                      onMove={(by) => {
                        const moved = [...conditions];
                        const [taken] = moved.splice(index, 1);
                        moved.splice(index + by, 0, taken!);
                        setConditions(moved);
                      }}
                    />
                  ))}
                </ol>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="self-start"
                disabled={disabled}
                onClick={() => setConditions([...conditions, blankCondition()])}
              >
                <Plus className="size-4" aria-hidden="true" />
                {t("words.rules.conditions.add")}
              </Button>
            </FieldSet>
            <DiscountPart
              discount={model.discount}
              problems={problems}
              money={money}
              disabled={disabled}
              onChange={(discount) => change({ discount })}
            />
          </>
        )}
        <KeptRules rules={model.kept} />
      </FormFieldBoundary>
    </div>
  );
}

registerField<RulesModel>(
  COUPON_RULES,
  {
    control: RulesField,
    empty: () => modelOf([]),
    parse: (raw) => modelOf(raw),
    isEmpty: () => false,
    // The plain words are said beside each part; this only holds the form back.
    validate: (value, field) =>
      field.config?.locked === true || problemsOf(modelOf(value)).length === 0
        ? null
        : { key: "fix-marked" },
  },
  // A reload while developing runs this module again.
  { replace: true },
);
