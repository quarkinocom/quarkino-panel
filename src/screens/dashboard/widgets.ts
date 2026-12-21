import type { Answer, Body, Row } from "@/lib/api/shapes";
import { layoutOf, type DashboardWidget } from "@/lib/dashboard/types";

export type Board = Answer<"getDashboard">;
export type Tile = Board["widgets"][number];
export type Entry = Row<"listDashboardWidgets", "widgets">;
type Data = Record<string, unknown>;

/**
 * What a series counts, for the one widget whose answer leaves it out. The
 * catalogue says it in words: "Settled revenue per day (EUR cents)".
 */
const SERIES_CURRENCY: Readonly<Record<string, string>> = { "sales.timeseries": "EUR" };

/** `EUR_cents` is how a figure says it is in a currency's smallest unit. */
const inMinorUnits = (unit: unknown): string | null =>
  typeof unit === "string" ? (/^([A-Z]{3})_cents$/.exec(unit)?.[1] ?? null) : null;

/**
 * The server's payload, under the names the panel's renderers read.
 *
 * Nothing is worked out here: a unit becomes the currency it names, and a list
 * of records and a figure with a trend go to renderers of their own.
 */
function drawn(key: string, kind: string, data: Data | null | undefined) {
  if (kind === "stat") {
    if (!data) return { kind, data: null };
    const currency = inMinorUnits(data.unit);
    const figure = {
      ...data,
      ...(currency ? { currency } : typeof data.unit === "string" ? { caption: data.unit } : {}),
    };
    return { kind: Array.isArray(data.spark) ? "trend" : kind, data: figure };
  }
  if (kind === "list") return { kind: "records", data: data ?? null };
  if (kind === "timeseries" && data && SERIES_CURRENCY[key]) {
    return { kind, data: { ...data, currency: SERIES_CURRENCY[key] } };
  }
  return { kind, data: data ?? null };
}

/** One of the server's tiles as the grid takes it. */
export const toWidget = (tile: Tile): DashboardWidget => ({
  ...tile,
  ...drawn(tile.key, tile.kind, tile.data),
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
  | { is: "text" | "code"; name: string; value: string }
  | { is: "number" | "percent"; name: string; value: number }
  | { is: "money"; name: string; value: number; currency: string }
  | { is: "time"; name: string; value: string }
  | { is: "flag"; name: string; value: boolean }
  | { is: "texts"; name: string; value: string[] };

const CODES = new Set([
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
 */
export function factsOf(record: Readonly<Data>): Fact[] {
  const currency = typeof record.currency === "string" ? record.currency : null;
  return Object.entries(record).flatMap(([name, value]): Fact[] => {
    if (value === null || value === undefined || value === "") return [];
    if (name.endsWith("Cents") || name.endsWith("Minor")) {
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
    return [{ is: CODES.has(name) ? "code" : "text", name, value }];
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
