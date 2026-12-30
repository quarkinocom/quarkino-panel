"use client";
import { CircleAlert, CircleCheck } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import * as React from "react";

import { ChartCanvas } from "@/components/ui/chart-canvas";
import { registerBaseWidgetKinds } from "@/components/ui/dashboard-grid";
import { Gauge } from "@/components/ui/gauge";
import { NumberValue } from "@/components/ui/number-value";
import { RelativeTime } from "@/components/ui/relative-time";
import { Sparkline } from "@/components/ui/sparkline";
import { StatFigure } from "@/components/ui/stat-card";
import { StatusChip, type StatusTone } from "@/components/ui/status-chip";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableScroll,
} from "@/components/ui/table";
import { cn } from "@/lib/cn";
import { getWidgetKind, registerWidgetKind, type WidgetProps } from "@/lib/dashboard/registry";
import { displayTitle } from "@/lib/dashboard/types";
import { listContentTypes } from "@/lib/api/generated/quarkino-operations";
import { emptyListQuery } from "@/lib/api/list-query";
import { useList } from "@/lib/api/react/hooks";
import { useSession } from "@/lib/api/react/SessionProvider";
import { formatDay, minorUnitsToMajor } from "@/lib/format";
import { readUserAgent } from "@/screens/my-account/user-agent";

import { ActivityLine } from "./ActivityLine";
import { lineOf, type Fact, type RecordLine } from "./widgets";

type Data = Record<string, unknown>;

const list = (value: unknown): readonly unknown[] => (Array.isArray(value) ? value : []);
const text = (value: unknown): string => (typeof value === "string" ? value : "");

/** A reason to refuse a payload whose `field` is not a list, which is every kind's one way to break. */
const needsList = (field: string) => (data: Data | null | undefined) =>
  Array.isArray(data?.[field]) ? null : `expected \`${field}\` to be an array`;
const noneIn = (field: string) => (widget: WidgetProps["widget"]) =>
  list(widget.data?.[field]).length === 0;

/** A code the panel has a word for, and otherwise the code. */
function useCodeWord() {
  const t = useTranslations("screens.dashboard");
  return (group: "code" | "field", value: string) => {
    const key = `${group}.${group === "code" ? value.toLowerCase() : value}`;
    return /^[\w-]+$/.test(value) && t.has(key) ? t(key) : null;
  };
}

function CodeWord({ value }: { value: string }) {
  const word = useCodeWord()("code", value);
  return word ? <>{word}</> : <span dir="auto">{value}</span>;
}

/** A device as the account page says it: «Chrome on Linux». A script or nothing known is a dash. */
function DeviceValue({ agent }: { agent: string }) {
  const t = useTranslations("screens.dashboard");
  const { browser, system } = readUserAgent(agent);
  if (browser && system) return <>{t("browser-on", { browser, system })}</>;
  return <>{browser ?? system ?? t("nothing")}</>;
}

/** The fields that hold a device's `User-Agent`. */
const AGENT_FIELDS = new Set(["device", "userAgent"]);

const TYPES_QUERY = emptyListQuery(100);

/**
 * Content types by their key, read from their own list only where this role may read
 * them. A key nothing names stays a key.
 */
function useTypeNames(wanted: boolean): ReadonlyMap<string, string> {
  const may = useSession().offers(listContentTypes) !== "no";
  const { data } = useList<{ key?: string; name?: string | null }>(
    "content-types",
    listContentTypes.path,
    listContentTypes.list,
    TYPES_QUERY,
    { enabled: wanted && may },
  );
  return React.useMemo(
    () =>
      new Map(
        (data?.items ?? []).flatMap(({ key, name }) => (key && name ? [[key, name] as const] : [])),
      ),
    [data],
  );
}

function FactValue({ fact, types }: { fact: Fact; types?: ReadonlyMap<string, string> }) {
  const t = useTranslations("screens.dashboard");
  if (AGENT_FIELDS.has(fact.name) && fact.is === "text") return <DeviceValue agent={fact.value} />;
  const typeName =
    fact.name === "type" && typeof fact.value === "string" ? types?.get(fact.value) : undefined;
  if (typeName) return <span dir="auto">{typeName}</span>;
  switch (fact.is) {
    case "code":
      return <CodeWord value={fact.value} />;
    case "number":
      return <NumberValue value={fact.value} />;
    case "percent":
      return <NumberValue value={fact.value / 100} percent />;
    case "money":
      return <MinorMoney value={fact.value} currency={fact.currency} />;
    case "time":
      return <RelativeTime value={fact.value} />;
    case "flag":
      return <>{t(fact.value ? "yes" : "no")}</>;
    case "texts":
      return (
        <span className="flex flex-wrap gap-1">
          {fact.value.map((one) => (
            <StatusChip key={one} tone="warning">
              <span dir="auto">{one}</span>
            </StatusChip>
          ))}
        </span>
      );
    default:
      return (
        <span dir="auto" className="wrap-anywhere">
          {fact.value}
        </span>
      );
  }
}

function MinorMoney({ value, currency }: { value: number; currency: string }) {
  const locale = useLocale();
  return <NumberValue value={minorUnitsToMajor(value, { locale, currency })} currency={currency} />;
}

/** A dot and a bar in a tone: the fill, not the tint, so a thin line still reads. */
const FILL: Record<StatusTone, string> = {
  neutral: "bg-foreground-subtle",
  info: "bg-info",
  progress: "bg-primary",
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger",
};

/**
 * What a status code means at a glance, for the codes the panel knows. A code
 * it does not know is neutral: a colour is a claim, and an unknown state makes
 * none.
 */
const CODE_TONE: Readonly<Record<string, StatusTone>> = {
  published: "success",
  delivered: "success",
  completed: "success",
  active: "success",
  approved: "success",
  paid: "success",
  scheduled: "info",
  processing: "info",
  in_progress: "info",
  new: "info",
  shipped: "progress",
  pending: "warning",
  awaiting_payment: "warning",
  cancelled: "danger",
  canceled: "danger",
  failed: "danger",
  rejected: "danger",
};

const toneOfCode = (fact: Fact): StatusTone =>
  fact.is === "code" ? (CODE_TONE[fact.value.toLowerCase()] ?? "neutral") : "neutral";

type Count = RecordLine & { figure: Extract<Fact, { value: number }> };

/**
 * A list of counts by code, such as content or orders by status: every record
 * is a code and one plain number and nothing else.
 */
const asCounts = (lines: readonly RecordLine[]): Count[] | null =>
  lines.length > 0 &&
  lines.every(
    ({ lead, figure, rest }) => lead.is === "code" && figure?.is === "number" && rest.length === 0,
  )
    ? (lines as Count[])
    : null;

/**
 * Counts by status, each with its colour and a bar against the largest. The
 * bar is a picture of the number beside it, so it is hidden from a screen
 * reader, which reads the number.
 */
function CountRows({ counts }: { counts: readonly Count[] }) {
  const largest = Math.max(0, ...counts.map(({ figure }) => figure.value));
  return (
    <ul className="flex flex-col gap-3">
      {counts.map(({ lead, figure }, index) => {
        const fill = FILL[toneOfCode(lead)];
        const share = largest > 0 ? Math.max(0, figure.value) / largest : 0;
        return (
          <li key={index} className="flex flex-col gap-1.5">
            <div className="text-theme-sm flex items-baseline justify-between gap-3">
              <span className="text-foreground-muted flex min-w-0 items-center gap-2">
                <span aria-hidden="true" className={cn("size-2 shrink-0 rounded-full", fill)} />
                <span className="min-w-0 wrap-anywhere">
                  <FactValue fact={lead} />
                </span>
              </span>
              <span className="text-foreground shrink-0 font-medium tabular-nums">
                <FactValue fact={figure} />
              </span>
            </div>
            <div
              aria-hidden="true"
              className="bg-surface-sunken h-1.5 overflow-hidden rounded-full"
            >
              <div
                className={cn("h-full rounded-full", fill)}
                style={{ inlineSize: `${share * 100}%` }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function RecordsWidget({ widget }: WidgetProps) {
  const word = useCodeWord();
  const lines = list(widget.data?.items).flatMap((item) => {
    const line = item && typeof item === "object" ? lineOf(item as Data) : null;
    return line ? [line] : [];
  });
  // Content's own widgets say a type by its key.
  const types = useTypeNames(
    widget.category === "content" &&
      lines.some(({ lead, rest }) => [lead, ...rest].some(({ name }) => name === "type")),
  );
  const counts = asCounts(lines);
  if (counts) return <CountRows counts={counts} />;
  return (
    <ul className="divide-border flex flex-col divide-y">
      {lines.map(({ lead, figure, rest }, index) => (
        <li key={index} className="flex flex-col gap-1 py-2 first:pt-0 last:pb-0">
          <div className="text-theme-sm text-foreground flex items-baseline justify-between gap-3">
            <span className="min-w-0 wrap-anywhere">
              <FactValue fact={lead} />
            </span>
            {figure && (
              <span className="shrink-0 font-medium tabular-nums">
                <FactValue fact={figure} />
              </span>
            )}
          </div>
          {rest.length > 0 && (
            <dl className="text-theme-xs text-foreground-muted flex flex-wrap gap-x-3 gap-y-1">
              {rest.map((fact) => (
                <div key={fact.name} className="flex min-w-0 gap-1">
                  <dt className="text-foreground-subtle shrink-0">
                    {word("field", fact.name) ?? <span dir="ltr">{fact.name}</span>}
                  </dt>
                  <dd className="min-w-0">
                    <FactValue fact={fact} types={types} />
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </li>
      ))}
    </ul>
  );
}

function TrendWidget({ widget }: WidgetProps) {
  const data = widget.data ?? {};
  const points = list(data.spark).filter((one): one is number => typeof one === "number");
  return (
    <div className="flex flex-col gap-3">
      <StatFigure
        value={typeof data.value === "number" ? data.value : null}
        currency={text(data.currency) || undefined}
        delta={typeof data.delta === "number" ? data.delta : undefined}
        deltaLabel={text(data.deltaLabel) || undefined}
        deltaIsCount={typeof data.deltaIsCount === "boolean" ? data.deltaIsCount : undefined}
        caption={text(data.caption) || undefined}
      />
      {points.length > 1 && <Sparkline label={displayTitle(widget)} points={points} />}
    </div>
  );
}

function SeriesWidget({ widget }: WidgetProps) {
  const locale = useLocale();
  const currency = text(widget.data?.currency) || undefined;
  const points = list(widget.data?.series).flatMap((one) => {
    const { t: day, v } = (one ?? {}) as { t?: unknown; v?: unknown };
    return typeof day === "string" && typeof v === "number" ? [{ day, v }] : [];
  });
  const title = displayTitle(widget);
  return (
    <ChartCanvas
      kind="area"
      title={title}
      titleHidden
      unit={currency}
      categories={points.map(({ day }) => formatDay(day.slice(0, 10), { locale, style: "short" }))}
      series={[
        {
          name: title,
          data: points.map(({ v }) => (currency ? minorUnitsToMajor(v, { locale, currency }) : v)),
        },
      ]}
      empty={points.length === 0}
    />
  );
}

function TableWidget({ widget }: WidgetProps) {
  const columns = list(widget.data?.columns).map(String);
  return (
    <TableScroll label={displayTitle(widget)}>
      <Table aria-label={displayTitle(widget)}>
        <TableHeader>
          <TableRow>
            {columns.map((column) => (
              <TableHead key={column}>
                <span dir="auto">{column}</span>
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {list(widget.data?.rows).map((row, index) => (
            <TableRow key={index}>
              {list(row).map((cell, at) => (
                <TableCell key={at}>
                  {typeof cell === "number" ? (
                    <NumberValue value={cell} />
                  ) : (
                    <span dir="auto">{cell === null || cell === "" ? "—" : String(cell)}</span>
                  )}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableScroll>
  );
}

function GaugeWidget({ widget }: WidgetProps) {
  const { value, max, segments } = widget.data ?? {};
  return (
    <div className="flex flex-col gap-3">
      <Gauge
        title={displayTitle(widget)}
        value={typeof value === "number" ? value : 0}
        max={typeof max === "number" ? max : undefined}
      />
      <ul className="flex flex-col gap-1">
        {list(segments).map((one, index) => {
          const segment = (one ?? {}) as { label?: unknown; value?: unknown };
          return (
            <li key={index} className="text-theme-sm flex justify-between gap-3">
              <span dir="auto" className="text-foreground-muted min-w-0 wrap-anywhere">
                {text(segment.label)}
              </span>
              {typeof segment.value === "number" && <NumberValue value={segment.value} />}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

const STATE_TONE = { ok: "success", warn: "warning", down: "danger" } as const;
type State = keyof typeof STATE_TONE;
const isState = (value: unknown): value is State =>
  typeof value === "string" && Object.hasOwn(STATE_TONE, value);

/** The text colour of a state word, in the tone's strong shade so it holds its contrast. */
const STATE_TEXT: Record<StatusTone, string> = {
  neutral: "text-foreground-muted",
  info: "text-info-strong",
  progress: "text-primary-strong",
  success: "text-success-strong",
  warning: "text-warning-strong",
  danger: "text-danger-strong",
};

const BANNER: Record<StatusTone, string> = {
  neutral: "bg-surface-raised text-foreground-muted",
  info: "bg-info-subtle text-info-strong",
  progress: "bg-primary-subtle text-primary-strong",
  success: "bg-success-subtle text-success-strong",
  warning: "bg-warning-subtle text-warning-strong",
  danger: "bg-danger-subtle text-danger-strong",
};

const toneOfState = (state: unknown): StatusTone =>
  isState(state) ? STATE_TONE[state] : "neutral";

/** A check's name, by the panel's word for it where it has one. */
function useCheckName() {
  const t = useTranslations("screens.dashboard.check");
  return (name: string) => {
    const key = name.toLowerCase();
    return /^[\w-]+$/.test(key) && t.has(key) ? t(key) : name;
  };
}

/**
 * Readiness: one line that says whether all is well, and if not, which checks
 * are not; then each check with its state. Only what the server sends is
 * listed: a check it does not report is not drawn as healthy.
 */
function StatusWidget({ widget }: WidgetProps) {
  const t = useTranslations("screens.dashboard");
  const tState = useTranslations("screens.dashboard.state");
  const checkName = useCheckName();
  const checks = list(widget.data?.checks).map((one) => {
    const check = (one ?? {}) as { name?: unknown; state?: unknown; detail?: unknown };
    return { name: text(check.name), state: check.state, detail: text(check.detail) };
  });
  const failing = checks.filter(({ state }) => state !== "ok");
  const overall = widget.data?.state;
  const well = overall === "ok" && failing.length === 0;
  const tone: StatusTone = well
    ? "success"
    : overall === "down" || failing.some(({ state }) => state === "down")
      ? "danger"
      : "warning";
  const Glyph = well ? CircleCheck : CircleAlert;

  return (
    <div className="flex flex-col gap-3">
      <p
        className={cn(
          "rounded-control text-theme-sm flex items-center gap-2 px-3 py-2 font-medium",
          BANNER[tone],
        )}
      >
        <Glyph aria-hidden="true" className="size-4 shrink-0" />
        <span className="min-w-0 wrap-anywhere">
          {well
            ? t("all-well")
            : failing.length > 0
              ? t("trouble", {
                  names: failing.map(({ name }) => checkName(name)).join(t("separator")),
                })
              : tState(isState(overall) ? overall : "warn")}
        </span>
      </p>
      <ul className="flex w-full flex-col gap-2">
        {checks.map((check, index) => {
          const checkTone = toneOfState(check.state);
          return (
            <li key={index} className="text-theme-sm flex items-start justify-between gap-3">
              <span className="text-foreground flex min-w-0 items-start gap-2">
                <span
                  aria-hidden="true"
                  className={cn("mt-1.5 size-2 shrink-0 rounded-full", FILL[checkTone])}
                />
                <span dir="auto" className="min-w-0 wrap-anywhere">
                  {checkName(check.name)}
                  {check.detail && (
                    <span className="text-theme-xs text-foreground-muted block">
                      {check.detail}
                    </span>
                  )}
                </span>
              </span>
              <span className={cn("shrink-0 font-medium", STATE_TEXT[checkTone])}>
                {isState(check.state) ? (
                  tState(check.state)
                ) : (
                  <span dir="ltr">{String(check.state)}</span>
                )}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function FeedWidget({ widget }: WidgetProps) {
  return (
    <ul className="divide-border flex flex-col divide-y">
      {list(widget.data?.events).map((one, index) => {
        const event = (one ?? {}) as Data;
        return (
          <li key={index} className="flex flex-col gap-0.5 py-2 first:pt-0 last:pb-0">
            <span className="text-theme-sm text-foreground wrap-anywhere">
              <ActivityLine
                actor={text(event.actor)}
                action={text(event.action)}
                target={text(event.target)}
              />
            </span>
            {text(event.at) && (
              <span className="text-theme-xs text-foreground-subtle">
                <RelativeTime value={text(event.at)} />
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Every kind the server sends, beside the two the grid brings.
 *
 * By kind and never by key, so that a widget a module adds is drawn without a
 * change here; a kind that is not here keeps its tile and says so.
 */
export function registerDashboardKinds(): void {
  registerBaseWidgetKinds();
  if (getWidgetKind("records")) return;
  registerWidgetKind("records", {
    render: RecordsWidget,
    check: needsList("items"),
    isEmpty: noneIn("items"),
  });
  registerWidgetKind("trend", {
    render: TrendWidget,
    check: (data) => (typeof data?.value === "number" ? null : "expected `value` to be a number"),
  });
  registerWidgetKind("timeseries", {
    render: SeriesWidget,
    check: needsList("series"),
    isEmpty: noneIn("series"),
  });
  registerWidgetKind("table", {
    render: TableWidget,
    check: (data) => needsList("columns")(data) ?? needsList("rows")(data),
    isEmpty: noneIn("rows"),
  });
  registerWidgetKind("gauge", {
    render: GaugeWidget,
    check: (data) => (typeof data?.value === "number" ? null : "expected `value` to be a number"),
  });
  registerWidgetKind("status", { render: StatusWidget, check: needsList("checks") });
  registerWidgetKind("feed", {
    render: FeedWidget,
    check: needsList("events"),
    isEmpty: noneIn("events"),
  });
}
