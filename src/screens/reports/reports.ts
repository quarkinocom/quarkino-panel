import {
  daysInCalendarMonth,
  fromCalendarDate,
  toIsoDay,
  type CalendarSystem,
  type DaySpan,
} from "@/lib/calendar";
import type { Answer, Body, Row } from "@/lib/api/shapes";
import type { FormValues } from "@/lib/forms/types";
import { formatDay, minorUnitsToMajor, monthName, toLocaleDigits } from "@/lib/format";
import type { CellValue, Chip, Reading } from "@/lib/pages/binding";

export type Report = Row<"listReports", "reports">;
export type Result = Extract<Answer<"runReport">, { columns: unknown }>;
export type Column = Result["columns"][number];
export type Series = Result["series"][number];
export type Annotation = NonNullable<Result["annotations"]>[number];
export type Schedule = Row<"listReportSchedules", "schedules">;
/** A question too heavy to answer at once: the run it is being answered by. */
export type Handle = Pick<Answer<"getReportRun">, "id" | "status" | "reason">;
export type Run = Result | { handle?: Handle };

export type Granularity = NonNullable<Body<"exportReport">["granularity"]>;
export const GRANULARITIES: readonly Granularity[] = ["day", "month", "quarter", "year"];
export const COMPARISONS = ["none", "previous_period", "previous_year"] as const;
type Comparison = (typeof COMPARISONS)[number];

const oneOf = <T extends string>(
  value: string | null | undefined,
  all: readonly T[],
): T | undefined => all.find((one) => one === value);

const calendarOf = (value: string | null | undefined): CalendarSystem | undefined =>
  oneOf(value, ["gregory", "persian"]);

/** What is asked of a report. The address holds it, so a question can be sent to somebody. */
export interface Ask {
  from?: string;
  to?: string;
  granularity?: Granularity;
  calendar?: CalendarSystem;
  compare: Comparison;
  filters: Readonly<Record<string, string>>;
  page: number;
}

export const NOTHING_ASKED: Ask = { compare: "none", filters: {}, page: 1 };
export const ROWS = 50;

/** A report's own filters stand under this, so none can be mistaken for the page's. */
const FILTER = "q.";
const DAY = /^\d{4}-\d{2}-\d{2}$/;

export function askOf(address: URLSearchParams): Ask {
  const day = (name: string) => {
    const value = address.get(name);
    return value && DAY.test(value) ? value : undefined;
  };
  const filters: Record<string, string> = {};
  for (const [name, value] of address)
    if (name.startsWith(FILTER) && value) filters[name.slice(FILTER.length)] = value;
  return {
    from: day("from"),
    to: day("to"),
    granularity: oneOf(address.get("group"), GRANULARITIES),
    calendar: calendarOf(address.get("calendar")),
    compare: oneOf(address.get("compare"), COMPARISONS) ?? "none",
    filters,
    page: Math.max(1, Math.trunc(Number(address.get("page"))) || 1),
  };
}

export function addressOf(ask: Ask): URLSearchParams {
  const address = new URLSearchParams();
  if (ask.from) address.set("from", ask.from);
  if (ask.to) address.set("to", ask.to);
  if (ask.granularity) address.set("group", ask.granularity);
  if (ask.calendar) address.set("calendar", ask.calendar);
  if (ask.compare !== "none") address.set("compare", ask.compare);
  for (const [name, value] of Object.entries(ask.filters))
    if (value) address.set(`${FILTER}${name}`, value);
  if (ask.page > 1) address.set("page", String(ask.page));
  return address;
}

/** The part of a question that says which figures: a run and the records behind it share it. */
export function populationOf({
  from,
  to,
  granularity,
  calendar,
  filters,
}: Ask): Record<string, string> {
  return {
    ...filters,
    ...(from && { from }),
    ...(to && { to }),
    // A picker's days are ISO days, whatever calendar the shop reads.
    ...((from || to) && { windowCalendar: "gregory" }),
    ...(granularity && { granularity }),
    ...(calendar && { calendar }),
  };
}

export const queryOf = (ask: Ask): Record<string, string> => ({
  ...populationOf(ask),
  ...(ask.compare !== "none" && { compare: ask.compare }),
  page: String(ask.page),
  pageSize: String(ROWS),
});

/* ------------------------------------------------------------------ filters */

export interface ReportFilter {
  key: string;
  kind: "text" | "number" | "flag" | "choice";
  options: readonly string[];
  /** The server's own sentence, in English. */
  help?: string;
  placeholder?: string;
  required: boolean;
}

/** The filters a report declares, as controls. */
export function filtersOf({ filterSchema }: Report): ReportFilter[] {
  return Object.entries(filterSchema?.properties ?? {}).flatMap(([key, raw]) => {
    if (!raw || typeof raw !== "object") return [];
    const own = raw as Record<string, unknown>;
    const options = Array.isArray(own.enum) ? own.enum.map(String) : [];
    return {
      key,
      kind:
        options.length > 0
          ? ("choice" as const)
          : own.type === "boolean"
            ? ("flag" as const)
            : own.type === "integer" || own.type === "number"
              ? ("number" as const)
              : ("text" as const),
      options,
      help: typeof own.description === "string" ? own.description : undefined,
      placeholder: own.default === undefined ? undefined : String(own.default),
      required: filterSchema?.required?.includes(key) ?? false,
    };
  });
}

/** An address holds text. A body has to say a number as one. */
export function typedFilters(
  report: Report,
  filters: Readonly<Record<string, string>>,
): Record<string, unknown> {
  const kinds = new Map(filtersOf(report).map(({ key, kind }) => [key, kind]));
  return Object.fromEntries(
    Object.entries(filters).map(([key, value]) => {
      const kind = kinds.get(key);
      if (kind === "number" && value.trim() !== "" && !Number.isNaN(Number(value)))
        return [key, Number(value)];
      if (kind === "flag") return [key, value === "true"];
      return [key, value];
    }),
  );
}

export const canCompare = ({ series }: Report) =>
  (series ?? []).some(({ axis }) => axis === "time");

/* ------------------------------------------------------------------ periods */

/** The days a period covers: `2026`, `2026-Q1`, `2026-12` and `2026-12-20`, in its own calendar. */
export function spanOf(period: string, calendar: CalendarSystem): DaySpan | null {
  const parts = /^(\d{4})(?:-(?:Q([1-4])|(\d{2})(?:-(\d{2}))?))?$/.exec(period);
  if (!parts) return null;
  const [, y, quarter, month, day] = parts;
  const year = Number(y);
  const iso = (m: number, d: number) =>
    toIsoDay(fromCalendarDate({ year, month: m, day: d }, calendar));
  if (month && (Number(month) < 1 || Number(month) > 12)) return null;
  if (day) {
    const one = iso(Number(month), Number(day));
    return { from: one, to: one };
  }
  const first = quarter ? Number(quarter) * 3 - 2 : month ? Number(month) : 1;
  const last = quarter ? first + 2 : month ? first : 12;
  return { from: iso(first, 1), to: iso(last, daysInCalendarMonth(year, last, calendar)) };
}

/** A period as somebody reads it. What is no period is left as it came. */
export function periodName(period: string, calendar: string, locale: string): string {
  const system = calendarOf(calendar);
  const span = system && spanOf(period, system);
  if (!span) return period;
  if (DAY.test(period)) return formatDay(span.from, { locale, calendar: system });
  const month = /^(\d{4})-(\d{2})$/.exec(period);
  if (month) {
    const name = monthName(Number(month[1]), Number(month[2]), { locale, calendar: system });
    return `${name} ${toLocaleDigits(month[1]!, locale)}`;
  }
  return toLocaleDigits(period, locale);
}

/* ------------------------------------------------------------------- figures */

/** One value of a row, by what its column says it is. */
export function valueOf(
  column: Column,
  row: Readonly<Record<string, unknown>>,
  reading: Reading,
  calendar?: string,
): CellValue {
  const raw = row[column.key ?? ""];
  if (raw === null || raw === undefined || raw === "") return null;
  if (typeof raw === "number") {
    const currency = column.currencyKey && row[column.currencyKey];
    if (column.type === "money" && typeof currency === "string" && currency)
      return reading.money(raw, currency);
    if (column.type === "percent") return reading.words("percent-of", { value: raw });
    return raw;
  }
  if (typeof raw === "boolean") return raw;
  const text = typeof raw === "object" ? JSON.stringify(raw) : String(raw);
  if (column.key === "period" && calendar) return periodName(text, calendar, reading.locale);
  if (column.type === "date" && DAY.test(text)) return formatDay(text, { locale: reading.locale });
  return text;
}

export const isNumeric = ({ type }: Column) =>
  type === "number" || type === "integer" || type === "money" || type === "percent";

export interface Figure {
  id: string;
  label: string;
  value: number;
  currency?: string;
  previous?: { value: number; percent: number | null; delta: number };
}

const TOTALS: Readonly<Record<string, string>> = {
  windowGrossMinor: "total-gross",
  windowNetMinor: "total-net",
  windowOrders: "total-orders",
  claimsRaised: "total-claims",
};
const ISO_CURRENCY = /^[A-Z]{3}$/;

export interface CurrencyTotals {
  currency: string;
  /** By the figure's name, a whole number: money in the currency's smallest unit, or a count. */
  values: Readonly<Record<string, number>>;
}
export interface Totals {
  columns: { key: string; label: string; money: boolean }[];
  rows: CurrencyTotals[];
}

/**
 * What the window came to in each currency, where there are several: nothing here
 * adds them, for their sum is in none of them. A figure is called as the report's
 * own column of it, and one with no name in the answer is left out.
 */
export function totalsOf({ columns, totalsByCurrency }: Result, { words }: Reading): Totals | null {
  const rows = (totalsByCurrency ?? []).flatMap((raw) => {
    const row = raw as Record<string, unknown>;
    if (typeof row.currency !== "string") return [];
    const values = Object.entries(row).filter(
      (one): one is [string, number] => typeof one[1] === "number",
    );
    return { currency: row.currency, values: Object.fromEntries(values) };
  });
  if (rows.length < 2) return null;
  const keys = [...new Set(rows.flatMap(({ values }) => Object.keys(values)))];
  const drawn = keys.flatMap((key) => {
    const own = columns.find((column) => column.key === key);
    const label =
      own?.label ??
      // Only where there is any: it says that something is left out of every period.
      (key === "undatedRefundedMinor" && rows.some(({ values }) => values[key])
        ? words("col-undated")
        : undefined);
    return label ? [{ key, label, money: key.endsWith("Minor") }] : [];
  });
  return drawn.length > 0 ? { columns: drawn, rows } : null;
}

/** The totals the server gave for the whole window, with what it said they were before. */
export function figuresOf(
  { meta, comparison, totalsByCurrency }: Result,
  { words }: Reading,
): Figure[] {
  // Of several currencies these are the figures of one, which a count does not say.
  const several = (totalsByCurrency?.length ?? 0) > 1;
  const currency = [meta.windowCurrency, meta.seriesCurrency].find(
    (one): one is string => typeof one === "string" && ISO_CURRENCY.test(one),
  );
  return Object.entries(meta).flatMap(([id, value]) => {
    const name = TOTALS[id];
    // The rest of what a report says of itself has no words in the contract, and
    // an amount without a currency is not an amount.
    if (!name || typeof value !== "number") return [];
    const money = id.endsWith("Minor");
    if (money ? !currency : several) return [];
    const before = comparison?.deltas?.find(({ key }) => key === id);
    return {
      id,
      label: words(name),
      value,
      ...(money && { currency }),
      ...(before?.previous !== undefined &&
        before.delta !== undefined && {
          previous: {
            value: before.previous,
            delta: before.delta,
            percent: before.percent ?? null,
          },
        }),
    };
  });
}

/** What a report says of how it counts: sentences of the server's own. */
export const remarksOf = ({ meta }: Result): string[] =>
  Object.values(meta).filter(
    (one): one is string => typeof one === "string" && one.trim().includes(" "),
  );

/* -------------------------------------------------------------------- charts */

export interface Drawing {
  id: string;
  axis: "time" | "category";
  currency?: string;
  title: string;
  categories: string[];
  series: { name: string; data: number[] }[];
  /** How many points there are, where not all of them are drawn. */
  of?: number;
}

const BARS = 12;

/**
 * One chart for each unit: two on one axis would compare what cannot be. The
 * answer's figures as they are, in whole units of their currency.
 */
export function drawingsOf(
  { series, calendar, comparison }: Result,
  { locale, words }: Reading,
): Drawing[] {
  const byUnit = new Map<string, Series[]>();
  for (const one of series) {
    if (!one.points?.length) continue;
    const unit = [one.axis, one.unit, one.currency].join("|");
    byUnit.set(unit, [...(byUnit.get(unit) ?? []), one]);
  }
  return [...byUnit].map(([id, group]) => {
    const [first] = group as [Series, ...Series[]];
    const { currency, minorUnits } = first;
    const time = first.axis === "time";
    const all = first.points ?? [];
    const shown = time ? all : all.slice(0, BARS);
    const major = (value: number) =>
      minorUnits && currency && ISO_CURRENCY.test(currency)
        ? minorUnitsToMajor(value, { locale, currency })
        : value;
    const line = (one: Series, name: string) => {
      const at = new Map((one.points ?? []).map(({ t, v }) => [t, v ?? 0]));
      return { name, data: shown.map(({ t }) => major(at.get(t) ?? 0)) };
    };
    const lines = group.map((one) => line(one, one.label ?? one.key ?? ""));
    // One figure, and as many periods before as now: the n-th beside the n-th.
    const before =
      time && group.length === 1
        ? comparison?.series?.find(
            ({ key, currency: own }) => key === first.key && own === currency,
          )
        : undefined;
    if (before?.points?.length === shown.length && comparison?.mode)
      lines.push({
        name: words(comparison.mode === "previous_year" ? "previous_year" : "previous_period"),
        data: before.points.map(({ v }) => major(v ?? 0)),
      });
    return {
      id,
      axis: time ? "time" : "category",
      ...(currency && { currency }),
      title: group.map(({ label, key }) => label ?? key ?? "").join(" · "),
      categories: shown.map(({ t = "" }) => (time ? periodName(t, calendar, locale) : t)),
      series: lines,
      ...(shown.length < all.length && { of: all.length }),
    };
  });
}

/* ------------------------------------------------------------------- records */

export interface Opened {
  measure: string;
  cell: Record<string, string>;
  column: string;
  shown: string;
}

/** What opens the records behind a figure, where the report has them and the row says whose. */
export function openedBy(
  { drillThrough }: Report,
  column: Column,
  row: Readonly<Record<string, unknown>>,
  shown: string,
): Opened | null {
  if (!drillThrough || !column.key || !drillThrough.measures?.includes(column.key)) return null;
  if (typeof row[column.key] !== "number") return null;
  const cell: Record<string, string> = {};
  for (const key of drillThrough.keys ?? []) {
    const value = row[key];
    if (value === null || value === undefined || value === "") return null;
    cell[`cell.${key}`] = String(value);
  }
  return { measure: column.key, cell, column: column.label ?? column.key, shown };
}

/* ----------------------------------------------------------------- catalogue */

/** A report beside its category's heading, which only the catalogue as a whole says. */
export type Listed = Report & { heading?: string };

/** The catalogue in the order of its categories, each report with its category's own heading. */
export function catalogued({ reports, categories }: Answer<"listReports">): Listed[] {
  const place = new Map((categories ?? []).map(({ key, label }, at) => [key, { at, label }]));
  const last = place.size;
  return (reports ?? [])
    .map((report) => ({ ...report, heading: place.get(report.category ?? "")?.label }))
    .sort(
      (a, b) =>
        (place.get(a.category ?? "")?.at ?? last) - (place.get(b.category ?? "")?.at ?? last),
    );
}

export function abilitiesOf(report: Report, { words }: Reading): Chip[] {
  const chip = (when: boolean | undefined, label: string, tone: Chip["tone"] = "neutral") =>
    when ? [{ label: words(label), tone }] : [];
  return [
    ...chip(canCompare(report), "can-compare"),
    ...chip((report.alertMetrics ?? []).length > 0, "can-alert", "info"),
    ...chip(Boolean(report.drillThrough), "can-open", "info"),
    ...chip(
      report.columns?.some(({ personal }) => personal),
      "can-personal",
      "warning",
    ),
    ...chip(report.heavy, "can-heavy"),
  ];
}

/* ----------------------------------------------------------------- schedules */

const two = (value: number) => String(value).padStart(2, "0");
/** Minutes past midnight as a clock, and back. */
export const clockOf = (minute: number) => `${two(Math.floor(minute / 60))}:${two(minute % 60)}`;
export function minuteOf(clock: string): number | undefined {
  const parts = /^(\d{1,2}):(\d{2})$/.exec(clock.trim());
  if (!parts) return undefined;
  const minute = Number(parts[1]) * 60 + Number(parts[2]);
  return minute < 1440 ? minute : undefined;
}

const timeOf = ({ sendAtMinute }: Schedule, locale: string) =>
  toLocaleDigits(clockOf(sendAtMinute ?? 0), locale);

export function repeats(schedule: Schedule, { words, locale }: Reading): string {
  const time = timeOf(schedule, locale);
  if (schedule.cadence === "WEEKLY")
    return words("every-week", { day: words(`weekday-${schedule.dayOfWeek ?? 0}`), time });
  if (schedule.cadence === "MONTHLY")
    return words("every-month", { day: schedule.dayOfMonth ?? 1, time });
  return words("every-day", { time });
}

export const filtersText = ({ filters }: Schedule): string =>
  Object.entries(filters ?? {})
    .map(([key, value]) => `${key}=${typeof value === "object" ? JSON.stringify(value) : value}`)
    .join(", ");

/** "The report's own", "the shop's own": `null` in the contract, and no option may be empty. */
export const DEFAULT = "default";

const number = (value: unknown) => (typeof value === "number" ? value : undefined);

/** A save replaces the whole schedule, so a form sends all of it. */
export function scheduleBody(values: FormValues): Body<"createReportSchedule"> {
  const text = (key: string) => String(values[key] ?? "").trim();
  const cadence = text("cadence") as Schedule["cadence"] & Body<"createReportSchedule">["cadence"];
  const pairs = (Array.isArray(values.filters) ? values.filters : []) as {
    key: string;
    value: string;
  }[];
  const [below, above] = [number(values.belowPercent), number(values.abovePercent)];
  const sendAtMinute = minuteOf(text("sendAt"));
  return {
    name: text("name"),
    reportKey: text("reportKey"),
    cadence,
    dayOfWeek: cadence === "WEEKLY" ? Number(values.dayOfWeek) : null,
    dayOfMonth: cadence === "MONTHLY" ? (number(values.dayOfMonth) ?? null) : null,
    ...(sendAtMinute !== undefined && { sendAtMinute }),
    rangeDays: number(values.rangeDays) ?? null,
    granularity: oneOf(text("granularity"), GRANULARITIES) ?? null,
    calendar: calendarOf(text("calendar")) ?? null,
    filters: Object.fromEntries(
      pairs.filter(({ key }) => key.trim()).map(({ key, value }) => [key.trim(), value]),
    ),
    format: text("format") === "XLSX" ? "XLSX" : "CSV",
    recipientIds: values.recipientIds as string[],
    anomalyRule: values.anomaly
      ? {
          // The choice names its report too, for one figure may be in two of them.
          metric: text("metric").split("|").at(-1) ?? "",
          comparison: text("comparison") === "previous_year" ? "previous_year" : "previous_period",
          band: {
            ...(below !== undefined && { belowPercent: below }),
            ...(above !== undefined && { abovePercent: above }),
          },
          reAlert: "once_until_recovered",
        }
      : null,
  };
}

export function scheduleValues(schedule: Schedule | undefined): FormValues {
  const rule = schedule?.anomalyRule;
  return {
    name: schedule?.name ?? "",
    reportKey: schedule?.reportKey ?? null,
    format: schedule?.format ?? "CSV",
    rangeDays: schedule?.rangeDays ?? null,
    granularity: schedule?.granularity ?? DEFAULT,
    calendar: schedule?.calendar ?? DEFAULT,
    filters: Object.entries(schedule?.filters ?? {}).map(([key, value]) => ({
      key,
      value: String(value),
    })),
    cadence: schedule?.cadence ?? "WEEKLY",
    dayOfWeek: String(schedule?.dayOfWeek ?? 1),
    dayOfMonth: schedule?.dayOfMonth ?? null,
    sendAt: clockOf(schedule?.sendAtMinute ?? 360),
    recipientIds: (schedule?.recipients ?? []).flatMap(({ userId }) => userId ?? []),
    anomaly: Boolean(rule),
    metric: rule ? `${schedule?.reportKey}|${rule.metric}` : null,
    comparison: rule?.comparison ?? "previous_period",
    belowPercent: rule?.band.belowPercent ?? null,
    abovePercent: rule?.band.abovePercent ?? null,
  };
}

/** The filters the panel names in both languages, by the key a report declares them under. */
const NAMED_FILTERS = new Set([
  "measure",
  "categoryTermId",
  "brandTermId",
  "minUnitPriceMinor",
  "maxUnitPriceMinor",
  "customerGroupKey",
  "limit",
  "currency",
  "reasonKey",
  "productUnitId",
  "unusedOnly",
  "minDaysInStock",
  "maxDaysInStock",
  "entryId",
  "currencyCode",
  "minTotalMinor",
  "maxTotalMinor",
  "maxPeriods",
  "planKey",
  "channelKind",
  "provider",
  "eventKey",
  "locale",
  "key",
  "campaign",
]);

/** The choices a filter offers, where the panel has words for them. */
const NAMED_OPTIONS: Readonly<Record<string, readonly string[]>> = {
  measure: ["revenue", "units"],
};

/**
 * A filter's name and help as the operator reads them. One the panel does not
 * know keeps the server's description, and is called by its key, which is all
 * there is.
 */
export function filterWords({ key, help }: ReportFilter, { words }: Pick<Reading, "words">) {
  if (!NAMED_FILTERS.has(key)) return { label: key, help, known: false };
  return {
    label: words(`filter.${key}.label`),
    help: words(`filter.${key}.help`),
    known: true,
  };
}

/** A filter's choice as the operator reads it. */
export function filterOption(key: string, option: string, { words }: Pick<Reading, "words">) {
  return NAMED_OPTIONS[key]?.includes(option) ? words(`filter.${key}.option.${option}`) : option;
}
