"use client";
import { useLocale, useTranslations } from "next-intl";
import * as React from "react";

import { ChartCanvas } from "@/components/ui/chart-canvas";
import { registerBaseWidgetKinds } from "@/components/ui/dashboard-grid";
import { Gauge } from "@/components/ui/gauge";
import { NumberValue } from "@/components/ui/number-value";
import { RelativeTime } from "@/components/ui/relative-time";
import { Sparkline } from "@/components/ui/sparkline";
import { StatFigure } from "@/components/ui/stat-card";
import { StatusChip } from "@/components/ui/status-chip";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableScroll,
} from "@/components/ui/table";
import { getWidgetKind, registerWidgetKind, type WidgetProps } from "@/lib/dashboard/registry";
import { displayTitle } from "@/lib/dashboard/types";
import { listContentTypes } from "@/lib/api/generated/quarkino-operations";
import { emptyListQuery } from "@/lib/api/list-query";
import { useList } from "@/lib/api/react/hooks";
import { useSession } from "@/lib/api/react/SessionProvider";
import { formatDay, minorUnitsToMajor } from "@/lib/format";
import { readUserAgent } from "@/screens/my-account/user-agent";

import { ActivityLine } from "./ActivityLine";
import { lineOf, type Fact } from "./widgets";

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

function StateChip({ state }: { state: unknown }) {
  const t = useTranslations("screens.dashboard.state");
  return isState(state) ? (
    <StatusChip tone={STATE_TONE[state]}>{t(state)}</StatusChip>
  ) : (
    <StatusChip tone="neutral">
      <span dir="ltr">{String(state)}</span>
    </StatusChip>
  );
}

/** A check's name, by the panel's word for it where it has one. */
function CheckName({ name }: { name: string }) {
  const t = useTranslations("screens.dashboard.check");
  const key = name.toLowerCase();
  return /^[\w-]+$/.test(key) && t.has(key) ? <>{t(key)}</> : <>{name}</>;
}

function StatusWidget({ widget }: WidgetProps) {
  return (
    <div className="flex flex-col items-start gap-3">
      <StateChip state={widget.data?.state} />
      <ul className="flex w-full flex-col gap-2">
        {list(widget.data?.checks).map((one, index) => {
          const check = (one ?? {}) as { name?: unknown; state?: unknown; detail?: unknown };
          return (
            <li key={index} className="text-theme-sm flex items-start justify-between gap-3">
              <span dir="auto" className="text-foreground min-w-0 wrap-anywhere">
                <CheckName name={text(check.name)} />
                {text(check.detail) && (
                  <span className="text-theme-xs text-foreground-muted block">
                    {text(check.detail)}
                  </span>
                )}
              </span>
              <StateChip state={check.state} />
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
