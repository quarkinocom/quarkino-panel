import type { Answer, Body, Row } from "@/lib/api/shapes";
import { layoutOf, type DashboardWidget } from "@/lib/dashboard/types";

export type Board = Answer<"getDashboard">;
export type Tile = Board["widgets"][number];
export type Entry = Row<"listDashboardWidgets", "widgets">;
type Data = Record<string, unknown>;

/** How a figure says it is money, in the smallest unit of its `currency`. */
const MINOR_UNITS = "minor_units";

/**
 * The currency a money figure is in, or null for money that names none. Without
 * one the server has added every currency into one number, which has no unit:
 * it is not drawn, rather than drawn in a currency the panel picked.
 */
const moneyOf = (data: Data): string | null | undefined =>
  data.unit !== MINOR_UNITS
    ? undefined
    : typeof data.currency === "string" && data.currency
      ? data.currency
      : null;

/**
 * The server's payload, under the names the panel's renderers read.
 *
 * Nothing is worked out here: money keeps the currency it came in, another unit
 * is said beside the figure, and a list of records and a figure with a trend go
 * to renderers of their own.
 */
function drawn(kind: string, data: Data | null | undefined) {
  if (kind === "stat") {
    if (!data) return { kind, data: null };
    const currency = moneyOf(data);
    const figure =
      currency === null
        ? { ...data, value: null, currency: undefined, delta: undefined, spark: undefined }
        : {
            ...data,
            ...(currency
              ? { currency }
              : typeof data.unit === "string"
                ? { caption: data.unit }
                : {}),
          };
    const trend = currency !== null && Array.isArray((data as { spark?: unknown }).spark);
    return { kind: trend ? "trend" : kind, data: figure };
  }
  if (kind === "list") return { kind: "records", data: data ?? null };
  if (kind === "timeseries" && data) {
    const currency = moneyOf(data);
    if (currency === null) return { kind, data: { ...data, series: [] } };
    return { kind, data: currency ? { ...data, currency } : data };
  }
  return { kind, data: data ?? null };
}

/** One of the server's tiles as the grid takes it. */
export const toWidget = (tile: Tile): DashboardWidget => ({
  ...tile,
  ...drawn(tile.kind, tile.data),
});

/** What a tile resolved to, on a tile that may since have been renamed or resized. */
export const withFigures = (widget: DashboardWidget, from: DashboardWidget): DashboardWidget => ({
  ...widget,
  kind: from.kind,
  data: from.data,
  error: from.error,
  cachedAt: from.cachedAt,
  stale: from.stale,
});

/**
 * A tile with what the operator stored for it told apart from what the server
 * calls it. The answer carries only the result of the two, and a save has to
 * send the first: anything else would freeze today's title, or lose a rename.
 */
export const withStored = (widget: DashboardWidget, entry: Entry | undefined): DashboardWidget => ({
  ...widget,
  override: {
    title: entry && widget.title === entry.title ? null : widget.title,
    color: widget.color ?? null,
    ...widget.override,
  },
});

export const layoutBody = (
  widgets: readonly DashboardWidget[],
  entries: readonly Entry[],
): Body<"saveDashboardLayout"> => ({
  widgets: layoutOf(
    widgets.map((widget) =>
      withStored(
        widget,
        entries.find(({ key }) => key === widget.key),
      ),
    ),
  ),
});

/** One field of a record, as the kind of thing its name and its value say it is. */
export type Fact =
  | { is: "text"; name: string; value: string }
  /** `said` is the server's own word for it, in the reader's language. */
  | { is: "code"; name: string; value: string; said?: string }
  | { is: "number" | "percent"; name: string; value: number }
  | { is: "money"; name: string; value: number; currency: string }
  | { is: "time"; name: string; value: string }
  | { is: "flag"; name: string; value: boolean }
  | { is: "texts"; name: string; value: string[] };

const CODES = new Set([
  // A count's name, such as `Draft` or `Admins`: a word the panel may have.
  "label",
  "currency",
  "status",
  "kind",
  "type",
  "method",
  "failureReason",
  "taxBehavior",
]);

/**
 * A list's record, field by field in the server's own order.
 *
 * By the field's name and never by the widget's key, so a module's own list is
 * drawn without the panel knowing it. An amount whose record names no currency
 * is left out: a figure in a currency the panel picked would be an invention.
 * The currency an amount is written in is not said again beside it.
 */
export function factsOf(record: Readonly<Data>): Fact[] {
  const currency = typeof record.currency === "string" ? record.currency : null;
  const isMoney = (name: string) => name.endsWith("Cents") || name.endsWith("Minor");
  const spent =
    currency !== null &&
    Object.entries(record).some(([name, value]) => isMoney(name) && typeof value === "number");
  return Object.entries(record).flatMap(([name, value]): Fact[] => {
    if (value === null || value === undefined || value === "") return [];
    // The message a label was read from: a key to know the label by, and nothing to show.
    if (name === "labelKey" && "label" in record) return [];
    if (name === "label" && typeof value === "string" && typeof record.labelKey === "string") {
      return [{ is: "code", name, value: record.labelKey.split(".").at(-1)!, said: value }];
    }
    if (name === "currency" && spent) return [];
    if (isMoney(name)) {
      return typeof value === "number" && currency ? [{ is: "money", name, value, currency }] : [];
    }
    if (typeof value === "number") {
      return [{ is: name === "percent" ? "percent" : "number", name, value }];
    }
    if (typeof value === "boolean") return [{ is: "flag", name, value }];
    if (Array.isArray(value)) {
      return value.length > 0 ? [{ is: "texts", name, value: value.map(String) }] : [];
    }
    if (typeof value !== "string") return [];
    if (name === "at" || name.endsWith("At")) return [{ is: "time", name, value }];
    return [CODES.has(name) ? { is: "code", name, value } : { is: "text", name, value }];
  });
}

export interface RecordLine {
  /** What the record is called. */
  lead: Fact;
  /** Its only figure, or the share the others explain. */
  figure?: Fact;
  rest: Fact[];
}

const isFigure = ({ is }: Fact) => is === "number" || is === "percent" || is === "money";

/** Which field stands for the record, and which are said under it. */
export function lineOf(record: Readonly<Data>): RecordLine | null {
  const facts = factsOf(record);
  const lead = facts.find(({ is }) => is === "text") ?? facts[0];
  if (!lead) return null;
  const others = facts.filter((fact) => fact !== lead);
  const figure =
    others.length === 1 && isFigure(others[0]!)
      ? others[0]
      : others.find(({ is }) => is === "percent");
  return { lead, figure, rest: others.filter((fact) => fact !== figure) };
}
