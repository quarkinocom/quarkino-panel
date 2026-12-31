"use client";

import { ChevronRight, RotateCw } from "lucide-react";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Heading, HeadingLevelProvider } from "@/components/ui/heading-level";
import { NumberValue } from "@/components/ui/number-value";
import { RelativeTime } from "@/components/ui/relative-time";
import { Skeleton, SkeletonText } from "@/components/ui/skeleton";
import { StatFigure } from "@/components/ui/stat-card";
import { StatusChip } from "@/components/ui/status-chip";
import { cn } from "@/lib/cn";
import {
  getWidgetKind,
  registerWidgetKind,
  widgetPayloadProblem,
  widgetState,
  type WidgetProps,
} from "@/lib/dashboard/registry";
import { widgetAccentValue } from "@/lib/dashboard/accents";
import {
  DASHBOARD_RANGES,
  WIDGET_SIZES,
  displayColour,
  displayTitle,
  moveWidget,
  resizeWidget,
  type DashboardRange,
  type DashboardWidget,
  type RefreshMode,
  type WidgetSize,
} from "@/lib/dashboard/types";

/**
 * How many columns each size spans.
 *
 * Four sizes and no coordinates, because that is all the layout endpoint
 * stores: `PUT /admin/dashboard/layout` takes `{ key, size, config }` in
 * order. Building a drag-anywhere canvas would be building something the
 * server cannot keep.
 */
const COLUMNS: Record<WidgetSize, number> = { S: 3, M: 6, L: 9, XL: 12 };

const SPAN: Record<number, string> = {
  3: "sm:col-span-3",
  6: "sm:col-span-6",
  9: "sm:col-span-9",
  12: "sm:col-span-12",
};

/**
 * The columns each card takes. Where the next card does not fit beside it, the
 * last of a row takes what is left, so no row has a hole in it. The last row
 * keeps its sizes: nothing follows it that would show one.
 */
export function columnsOf(widgets: readonly Pick<DashboardWidget, "size">[]): number[] {
  const columns = widgets.map(({ size }) => COLUMNS[size]);
  let filled = 0;
  widgets.forEach(({ size }, index) => {
    if (filled + COLUMNS[size] > 12) {
      columns[index - 1]! += 12 - filled;
      filled = 0;
    }
    filled += COLUMNS[size];
  });
  return columns;
}

/** A message key and its values, never a sentence. */
export interface ArrangeAction {
  key: string;
  values?: Record<string, string | number>;
}

export interface DashboardGridProps extends Omit<
  React.ComponentPropsWithoutRef<"div">,
  "onChange"
> {
  widgets: readonly DashboardWidget[];
  /**
   * Arranging is reorder and resize. Omit and the grid is read-only.
   *
   * The second argument says *which* action it was, as a message key and its
   * values rather than a sentence — the rule `SchemaForm`'s validation follows,
   * because a sentence built here would be an English one. A caller that only
   * wants the new arrangement ignores it; a caller wiring `useArrangement`
   * passes it straight through, so the announcement and the save are the same
   * event.
   */
  onChange?: (widgets: DashboardWidget[], action: ArrangeAction) => void;
  /**
   * What to announce, from the caller — the outcome of the save, which the grid
   * does not perform and cannot know.
   *
   * One live region on this component and not two: an operator with two polite
   * regions on one screen hears them in whatever order the browser settles on,
   * and the one that matters here contradicts the one that came before it.
   */
  announcement?: { key: string; values?: Record<string, string | number>; nonce: number } | null;
  /**
   * Re-resolve one widget — `GET /admin/dashboard/widgets/{key}`, not a page
   * reload. The mode is passed rather than defaulted: the button always sends
   * `hard`, because a refresh control that serves the cache is a control that
   * did nothing and said nothing.
   */
  onRefresh?: (key: string, mode: RefreshMode) => void;
  /** Which widget is currently re-resolving, so its card can say so. */
  refreshing?: string | null;
  /**
   * The day window these figures are for. Shown above them, because a number
   * with no window is not a measurement — the same argument `cachedAt` already
   * won for a number with no age.
   */
  range?: DashboardRange;
  /** Omit and the window is stated but not offered, which is a fork with no range parameter. */
  onRangeChange?: (range: DashboardRange) => void;
  /** The whole dashboard is still loading. Skeletons keep the arrangement's shape. */
  loading?: boolean;
  /**
   * Where a figure's age and its refresh are said. `card`, the default, gives
   * every card its own reading and its own button. `board` leaves both to the
   * caller, which says them once above the grid: a board of tiles resolved
   * together reads one age, and eight identical "just now"s beside eight
   * identical buttons are noise. A card that failed still offers to try again,
   * because that is a different fact from its age.
   */
  freshness?: "card" | "board";
}

/**
 * The arrangement, and one card per widget.
 *
 * `analytics` sets the rule the whole thing follows: **the panel reports, it
 * does not compute.** Quarkino resolves every widget server-side and sends the
 * layout with the data in it, so this renders a payload — and the two fields
 * that make that honest, `cachedAt` and `stale`, are the ones a client would
 * otherwise have to guess at.
 *
 * A failing widget is a *field on the widget*, not a failed request, so it
 * cannot take the dashboard down by construction. What is owed is a degraded
 * tile that offers to re-resolve that one widget.
 */
export function DashboardGrid({
  widgets,
  onChange,
  announcement,
  onRefresh,
  refreshing,
  range,
  onRangeChange,
  loading,
  freshness = "card",
  className,
  ...props
}: DashboardGridProps) {
  const t = useTranslations("dashboard.grid");
  const columns = columnsOf(widgets);

  if (loading) {
    return (
      <div {...props} className={cn("flex flex-col gap-4", className)}>
        <RangeStrip range={range} onRangeChange={onRangeChange} />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
          {/* Shaped like the arrangement rather than a spinner in a rectangle:
            the cards that are coming are the cards that are held open. */}
          {widgets.map((widget, index) => (
            <div key={widget.key} className={cn("col-span-1", SPAN[columns[index]!])}>
              <div className="border-border bg-surface rounded-surface flex flex-col gap-3 border p-4">
                <Skeleton className="h-4 w-28" />
                <SkeletonText lines={2} />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div {...props} className={cn("flex flex-col gap-4", className)}>
      <RangeStrip range={range} onRangeChange={onRangeChange} />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
        {widgets.map((widget, index) => (
          <div key={widget.key} className={cn("col-span-1", SPAN[columns[index]!])}>
            <WidgetCard
              widget={widget}
              onRefresh={onRefresh}
              refreshing={refreshing === widget.key}
              ownFreshness={freshness === "card"}
              arrange={
                onChange && {
                  first: index === 0,
                  last: index === widgets.length - 1,
                  move: (delta: number) =>
                    onChange(moveWidget(widgets, widget.key, delta), {
                      key: delta < 0 ? "moved-earlier" : "moved-later",
                      values: { widget: displayTitle(widget) },
                    }),
                  resize: (size: WidgetSize) =>
                    onChange(resizeWidget(widgets, widget.key, size), {
                      key: "resized",
                      values: { widget: displayTitle(widget), size },
                    }),
                }
              }
            />
          </div>
        ))}
        {widgets.length === 0 && (
          <p className="text-theme-sm text-foreground-subtle sm:col-span-12">{t("no-widgets")}</p>
        )}
      </div>
      {/* Politely: the operator pressed the control and is not waiting to be
          interrupted, but the card they moved is one they are very likely not
          looking at — an arrange button whose whole effect is a card changing
          places is a button with no effect at all for anyone who cannot see it
          happen. The failure announcement comes through the same region rather
          than a second one, because it contradicts the confirmation that
          preceded it and two polite regions arrive in whatever order the
          browser settles on. */}
      <span aria-live="polite" className="sr-only">
        {announcement ? t(announcement.key, announcement.values) : ""}
      </span>
    </div>
  );
}

/**
 * The window the figures below are for.
 *
 * Stated whether or not it can be changed, which is the point: a
 * dashboard whose numbers cover thirty days and never say so is a set of
 * confident figures for an unstated period, and the reader supplies the period
 * themselves — usually "now". `cachedAt` already won this argument for the age
 * of a number; this is the same argument for its span.
 *
 * Three options and not a picker, because `range` is `enum: [7, 30, 90]` on
 * both endpoints and *"out-of-range clamps to 30"*. Offering 45 would offer a
 * window the server silently replaces.
 *
 * Absent entirely when the caller passes no range — a fork whose backend has no
 * range parameter should not be shown a control for one, the same rule the
 * notification bell and the arrange buttons already follow.
 */
function RangeStrip({
  range,
  onRangeChange,
}: {
  range?: DashboardRange;
  onRangeChange?: (range: DashboardRange) => void;
}) {
  const t = useTranslations("dashboard.grid");
  if (range === undefined) return null;

  if (!onRangeChange) {
    return <p className="text-theme-xs text-foreground-subtle">{t("range", { days: range })}</p>;
  }

  return (
    // A group rather than a row of unrelated buttons: without the name, a
    // screen reader reaches three numbers with no idea what they set.
    <div role="group" aria-label={t("range-legend")} className="flex flex-wrap items-center gap-1">
      <span className="text-theme-xs text-foreground-subtle me-1">{t("range-legend")}</span>
      {DASHBOARD_RANGES.map((days) => (
        <Button
          key={days}
          size="sm"
          variant={days === range ? "outline" : "ghost"}
          aria-pressed={days === range}
          onClick={() => onRangeChange(days)}
        >
          {t("range", { days })}
        </Button>
      ))}
    </div>
  );
}

interface Arrange {
  first: boolean;
  last: boolean;
  move: (delta: number) => void;
  resize: (size: WidgetSize) => void;
}

function WidgetCard({
  widget,
  onRefresh,
  refreshing,
  ownFreshness,
  arrange,
}: {
  widget: DashboardWidget;
  onRefresh?: (key: string, mode: RefreshMode) => void;
  refreshing: boolean;
  ownFreshness: boolean;
  arrange?: Arrange | false;
}) {
  const t = useTranslations("dashboard.grid");
  const state = widgetState(widget);
  const entry = getWidgetKind(widget.kind);
  // What a person reads, which is the operator's rename where there is one and
  // the server's text where there is not. Every label on this card takes it —
  // an aria-label naming the tile by a title nobody can see would name the
  // wrong card out loud.
  const title = displayTitle(widget);
  // Two origins, one resolver. A server's colour is a hex and goes through the
  // same allowlist parser branding uses — it arrives at runtime and ends up in
  // a style attribute. An operator's is one of the six accents and becomes a
  // `var()`, so it still follows the theme and the fork's brand. A value that is
  // neither is a tile with no accent, which is a working tile.
  const accent = widgetAccentValue(displayColour(widget));
  // Read out before the guard below, because the reading is rendered from a
  // callback and a narrowing on `widget.cachedAt` does not survive into one —
  // which is `RelativeTime`'s union doing what it was written to do: a caller
  // whose value can be absent has to say which absence it is, and this one
  // cannot be absent at all.
  const cachedAt = widget.cachedAt;

  return (
    <section
      aria-label={title}
      aria-busy={refreshing || undefined}
      // The accent is a border on the inline-start edge rather than a fill:
      // an operator's colour behind their own text is a contrast decision the
      // operator did not know they were making, and half the palette they will
      // reach for makes the title unreadable in one of the two themes.
      style={accent ? { borderInlineStartColor: accent, borderInlineStartWidth: "3px" } : undefined}
      className="border-border bg-surface rounded-surface flex h-full flex-col gap-3 border p-4"
    >
      <header className="flex flex-wrap items-start gap-2">
        {/* The title is the server's or the operator's own — never this
            panel's — so its language does not follow the page's. `dir="auto"`
            keeps an English name inside a Persian dashboard reading as
            English, punctuation included. */}
        {/* The level where the grid sits: the grid draws no title of its own,
            so on a dashboard a widget is an `<h2>`, one under the page's
            `<h1>`. It was an `<h3>` then, a level skipped on every
            dashboard, and a fixed `<h2>` after — right on a dashboard and wrong
            anywhere else the grid is placed. */}
        <Heading dir="auto" className="text-theme-sm text-foreground min-w-0 flex-1 font-medium">
          {title}
        </Heading>

        {/* Cached and freshly fetched look different, because a number with no
            age is a claim rather than a reading. */}
        {ownFreshness && cachedAt && state !== "loading" && (
          <span className="text-theme-xs text-foreground-subtle">
            {widget.stale
              ? // A tag rather than a `{when}` string, because the reading is a
                // component: `RelativeTime` reads the distance from the shared
                // clock instead of `Date.now()` during render, and it carries
                // the exact instant in `dateTime` and in the title — which a
                // cache age had until now been claiming without.
                //
                // `whitespace-normal` undoes the component's own `nowrap`, and
                // that is measured rather than tidied: an `S` widget in the
                // catalogue's cell is **55px** and "3 hours ago" is **67px**,
                // so the unwrapped reading spilled 45px past the card and was
                // clipped by its neighbour. A reading inside a sentence, in a
                // box whose width is the caller's choice, has to be allowed to
                // break; `nowrap` is right where the component stands alone in
                // a row or a table cell.
                t.rich("cached", {
                  when: () => <RelativeTime value={cachedAt} className="whitespace-normal" />,
                })
              : t("fresh")}
          </span>
        )}

        {onRefresh && ownFreshness && (
          <Button
            size="sm"
            variant="ghost"
            loading={refreshing}
            aria-label={t("refresh", { widget: title })}
            onClick={() => onRefresh(widget.key, "hard")}
          >
            {/* The button already carries its name in `aria-label`, so the
                glyph is decoration and is hidden. `loading` on Button swaps in
                its own spinner, which is why this one does not spin. */}
            <RotateCw aria-hidden="true" className="size-4" />
          </Button>
        )}
      </header>

      {state === "loading" && <SkeletonText lines={2} />}

      {state === "error" && (
        <div className="flex flex-col items-start gap-2">
          <StatusChip tone="danger">{t("failed")}</StatusChip>
          {/* The tile degrades; the dashboard does not. And the retry
              re-resolves this widget alone rather than reloading the page. */}
          <p className="text-theme-xs text-foreground-muted">{t("failed-body")}</p>
          {onRefresh && (
            <Button size="sm" variant="outline" onClick={() => onRefresh(widget.key, "hard")}>
              {t("retry")}
            </Button>
          )}
        </div>
      )}

      {state === "empty" && (
        <HeadingLevelProvider level="nested">
          <EmptyState
            title={t("empty")}
            action={<span className="text-theme-xs text-foreground-subtle">{t("empty-hint")}</span>}
            className="border-0 px-0 py-4"
          />
        </HeadingLevelProvider>
      )}

      {state === "invalid" && <UnreadablePayload widget={widget} />}

      {state === "ready" && entry && (
        // Keyed on the widget, so a tile that recovers on the next resolution
        // is a fresh boundary rather than one still holding the old error.
        <WidgetBoundary key={widget.key} title={title}>
          <HeadingLevelProvider level="nested">
            <entry.render widget={widget} />
          </HeadingLevelProvider>
        </WidgetBoundary>
      )}
      {state === "ready" && !entry && (
        // A kind nothing registered still shows its tile. A widget the
        // operator arranged should not silently vanish because a fork has not
        // registered its renderer yet.
        <p className="text-theme-xs text-foreground-subtle">
          {t("unknown-kind", { kind: widget.kind })}
        </p>
      )}

      {arrange && (
        <div className="mt-auto flex flex-wrap items-center gap-1 pt-2">
          {/* Arranging by button, not by drag. `PUT /admin/dashboard/layout`
              stores order and size, so those are the two things to change —
              and doing it this way is keyboard-operable for free rather than
              as a second implementation. */}
          <Button
            size="sm"
            variant="ghost"
            disabled={arrange.first}
            aria-label={t("move-earlier", { widget: title })}
            onClick={() => arrange.move(-1)}
          >
            {/* One chevron, mirrored — `pagination.tsx`'s idiom, and the reason
                is that "earlier" is a position in a sequence rather than a side
                of the screen: in Persian the earlier card is the one to the
                right, so an icon that always points left points at the wrong
                card half the time. */}
            <ChevronRight aria-hidden="true" className="size-4 -scale-x-100 rtl:scale-x-100" />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            disabled={arrange.last}
            aria-label={t("move-later", { widget: title })}
            onClick={() => arrange.move(1)}
          >
            <ChevronRight aria-hidden="true" className="size-4 rtl:-scale-x-100" />
          </Button>
          {WIDGET_SIZES.map((size) => (
            <Button
              key={size}
              size="sm"
              variant={widget.size === size ? "outline" : "ghost"}
              aria-pressed={widget.size === size}
              aria-label={t("set-size", { widget: title, size })}
              onClick={() => arrange.resize(size)}
            >
              {size}
            </Button>
          ))}
        </div>
      )}
    </section>
  );
}

/**
 * A payload the kind's own check refused.
 *
 * The reason is a developer's, so it goes to the console and not to the tile:
 * "expected `value` to be a number" is not a sentence an operator can act on,
 * and it is not translated. What they get is the same shape as the failed tile
 * — a claim, and the offer to re-resolve — because from where they are sitting
 * those two are the same event: the number is not there.
 */
function UnreadablePayload({ widget }: { widget: DashboardWidget }) {
  const t = useTranslations("dashboard.grid");
  const problem = widgetPayloadProblem(widget);

  React.useEffect(() => {
    // Rule 8 is "open the page and read the console", and this is what it reads.
    // Guarded on the environment rather than logged always: a payload the panel
    // cannot draw is a contract defect somebody has to fix, and a production
    // console filling with it helps nobody who is looking at the dashboard.
    if (problem && process.env.NODE_ENV !== "production") {
      console.warn(`[dashboard] widget "${widget.key}" (${widget.kind}): ${problem}`);
    }
  }, [problem, widget.key, widget.kind]);

  return (
    <div className="flex flex-col items-start gap-2">
      <StatusChip tone="warning">{t("unreadable")}</StatusChip>
      <p className="text-theme-xs text-foreground-muted">{t("unreadable-body")}</p>
    </div>
  );
}

/**
 * One tile's renderer, caught.
 *
 * The harm is not really "the payload was wrong" — it is that one wrong
 * field takes the whole dashboard with it, and a `check` only catches the
 * shapes somebody predicted. A fork's renderer can throw for reasons no guard
 * anticipated, and React unmounts the entire tree for an uncaught render error.
 * So the promise "a failing widget cannot take the dashboard down", which the
 * server already keeps for a failed *resolution*, is kept here for a failed
 * *render* too.
 *
 * A class, because an error boundary still has no hook equivalent in React 19.
 */
class WidgetBoundary extends React.Component<
  { title: string; children: React.ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    if (process.env.NODE_ENV !== "production") {
      console.error(`[dashboard] widget "${this.props.title}" threw while rendering`, error);
    }
  }

  render() {
    return this.state.failed ? <BoundaryFallback /> : this.props.children;
  }
}

function BoundaryFallback() {
  const t = useTranslations("dashboard.grid");
  return (
    <div className="flex flex-col items-start gap-2">
      <StatusChip tone="warning">{t("unreadable")}</StatusChip>
      <p className="text-theme-xs text-foreground-muted">{t("unreadable-body")}</p>
    </div>
  );
}

/* ---- The two kinds the base can own -------------------------------------
 *
 * `stat` and `list` are generic: a count, and a handful of rows with a label.
 * `timeseries` is deliberately absent — charts and their token binding are
 * a separate piece of work, and registering a half-drawn one here would be the wrong half.
 */

/**
 * Idempotent, and the idempotence is read from the registry rather than kept
 * beside it.
 *
 * There used to be a module-level `registered` boolean as well, and the two
 * disagreed the moment anything called `clearWidgetKinds` — the seam that
 * exists precisely so a test can start from an empty registry. The latch stayed
 * true, the re-registration became a no-op, and the map stayed empty. Nothing
 * failed: the tests that cleared and re-registered were asserting on a tile's
 * name and its controls, none of which need a renderer, so they passed while
 * every card on the page said "No renderer registered for stat". Found by
 * writing the first assertion in this file that actually read a figure.
 *
 * One source of truth. The registry already knows whether it holds these.
 */
export function registerBaseWidgetKinds(): void {
  if (getWidgetKind("stat")) return;

  registerWidgetKind("stat", {
    render: StatWidget,
    // Zero is an answer: "0 open cases" is a working system reporting.
    isEmpty: (widget) => widget.data?.value === undefined || widget.data?.value === null,
    // Absent is not wrong — that is `isEmpty`'s business, and a stat that
    // resolved to nothing is a different fact from one that resolved to a
    // string. Present-and-not-a-number is what nothing else would catch: the
    // renderer would fall back to `0` and draw a confident, invented figure.
    check: (data) => {
      const value = data?.value;
      if (value !== undefined && value !== null && typeof value !== "number") {
        return `expected \`value\` to be a number, got ${typeof value}`;
      }
      if (data?.caption !== undefined && typeof data.caption !== "string") {
        return `expected \`caption\` to be a string, got ${typeof data.caption}`;
      }
      return null;
    },
  });

  registerWidgetKind("list", {
    render: ListWidget,
    isEmpty: (widget) =>
      !Array.isArray(widget.data?.items) || (widget.data.items as unknown[]).length === 0,
    // `items` absent reads as empty, on the same rule. `items` present and not
    // an array is a payload nobody can draw, and the renderer's own fallback
    // would quietly show an empty list — a tile reporting "nothing" about data
    // that arrived and was wrong.
    check: (data) => {
      if (data?.items !== undefined && !Array.isArray(data.items)) {
        return `expected \`items\` to be an array, got ${typeof data.items}`;
      }
      return null;
    },
  });
}

/**
 * The stat widget: the payload read defensively, and drawn by `StatFigure`
 *, which is the same figure a detail screen can use on its own.
 */
function StatWidget({ widget }: WidgetProps) {
  const data = widget.data ?? {};
  return (
    <StatFigure
      value={typeof data.value === "number" ? data.value : 0}
      currency={typeof data.currency === "string" ? data.currency : undefined}
      percent={data.percent === true}
      delta={typeof data.delta === "number" ? data.delta : undefined}
      deltaLabel={typeof data.deltaLabel === "string" ? data.deltaLabel : undefined}
      deltaIsCount={typeof data.deltaIsCount === "boolean" ? data.deltaIsCount : undefined}
      caption={typeof data.caption === "string" ? data.caption : undefined}
    />
  );
}

function ListWidget({ widget }: WidgetProps) {
  const items = Array.isArray(widget.data?.items) ? (widget.data.items as unknown[]) : [];
  return (
    <ul className="flex flex-col gap-1.5">
      {items.slice(0, 6).map((item, index) => {
        const row = (item ?? {}) as { label?: unknown; value?: unknown };
        return (
          <li key={index} className="flex items-baseline justify-between gap-3">
            {/* Every string in a row is the server's, and a Persian dashboard
                listing English regions is the normal case in this base rather
                than an edge one. */}
            <span dir="auto" className="text-theme-sm text-foreground-muted min-w-0 truncate">
              {String(row.label ?? "")}
            </span>
            {typeof row.value === "number" ? (
              <NumberValue
                value={row.value}
                className="text-theme-sm text-foreground tabular-nums"
              />
            ) : (
              // A null cell is an em dash, never blank: "we have no value for
              // this" and "this is blank" must not look the same, and an empty
              // right-hand column reads as a rendering fault rather than as an
              // absence somebody should ask about.
              <span dir="auto" className="text-theme-sm text-foreground-subtle">
                {row.value === null || row.value === undefined || row.value === ""
                  ? "\u2014"
                  : String(row.value)}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
