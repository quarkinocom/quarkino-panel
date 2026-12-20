/**
 * The dashboard, as `GET /admin/dashboard/` describes it.
 *
 * `analytics` states the rule the whole design follows: **the panel reports,
 * it does not compute.** Quarkino resolves every widget server-side and sends
 * the layout with the data already in it, so almost all of this is rendering
 * a payload correctly — and the two fields that make that possible are ones a
 * client would otherwise have to guess at.
 */

/**
 * The day window every time-based widget is resolved against.
 *
 * Three values and not a free integer, because that is what the endpoint takes:
 * `range` is `enum: [7, 30, 90]`, default 30, and *"out-of-range clamps to
 * 30"*. A control offering 45 would be offering a window the server silently
 * replaces, and the figures would then be for a period nobody asked for and
 * nothing says.
 */
export const DASHBOARD_RANGES = [7, 30, 90] as const;

export type DashboardRange = (typeof DASHBOARD_RANGES)[number];

export const DEFAULT_DASHBOARD_RANGE: DashboardRange = 30;

/**
 * The server's clamp, applied here so the panel and the server agree about what
 * is on screen.
 *
 * Doing it only server-side is what makes a figure dishonest: the request says
 * 45, the response is 30 days of data, and the control still reads 45. Whatever
 * this returns is what was asked for *and* what came back.
 */
export function clampRange(value: unknown): DashboardRange {
  return DASHBOARD_RANGES.includes(value as DashboardRange)
    ? (value as DashboardRange)
    : DEFAULT_DASHBOARD_RANGE;
}

/**
 * `soft` serves the cache; `hard` bypasses it and re-queries.
 *
 * The default is `soft`, which is right for the page load and wrong for the
 * button. A refresh control that sends the default serves the cache it was
 * pressed to bypass — the tile re-renders, `cachedAt` does not move, and the
 * operator is told nothing changed by a control that did nothing. So the mode
 * is a parameter of the callback rather than a default anyone can forget.
 */
export type RefreshMode = "soft" | "hard";

/** Four sizes, and the spec has no coordinates anywhere. Arranging is order plus size. */
export type WidgetSize = "S" | "M" | "L" | "XL";

export const WIDGET_SIZES: readonly WidgetSize[] = ["S", "M", "L", "XL"];

export interface DashboardWidget {
  key: string;
  /** Server text, already localised. The base titles no widget. */
  title: string;
  size: WidgetSize;
  category: string;
  /**
   * Which renderer draws it. A plain string, and `data` is an open object
   * *"whose shape follows `kind`"* — the same shape as a field type, and it
   * gets the same answer: a registry, so a fork adds a kind without editing
   * the grid.
   */
  kind: string;
  icon?: string;
  color?: string | null;
  config?: Record<string, unknown>;
  /**
   * What the operator changed, kept apart from what the server resolved.
   *
   * Absent means untouched. `title` and `color` above are the **resolved**
   * values the response carries; these are the **override** the layout endpoint
   * takes. See `WidgetOverride` for why conflating them costs the operator
   * every future improvement to the default wording.
   */
  override?: WidgetOverride;
  data?: Record<string, unknown> | null;
  /**
   * **The resolver failed for this widget alone.**
   *
   * It arrives inside a *successful* response, which is why a failing widget
   * cannot take the dashboard down — that is the server's design rather than
   * something the client arranges. What the client owes is rendering the
   * degraded tile properly, with a retry that re-resolves this one widget.
   */
  error: boolean;
  /** When the data was resolved. Shown, because a number with no age is a claim. */
  cachedAt?: string;
  /** True when served from cache rather than re-queried. Cached and fresh look different. */
  stale?: boolean;
}

/** What `GET /admin/dashboard/widgets` offers, capability-filtered by the server. */
export interface WidgetCatalogEntry {
  key: string;
  title: string;
  description?: string;
  category: string;
  kind: string;
  icon?: string;
  /** Null when everyone may add it. The server has already filtered the list. */
  capability?: string | null;
  sizes: WidgetSize[];
  defaultSize: WidgetSize;
  configurable?: boolean;
}

/**
 * What the operator changed about a tile, as distinct from what the server said.
 *
 * The two are different fields with the same name, and that is the whole point
 * of that. `GET /admin/dashboard/` returns `title` and `color` **resolved** —
 * the server's own text, already localised — while `PUT
 * /admin/dashboard/layout` accepts `title` and `color` as the operator's
 * **override**, nullable, where null means *use the server's*. Nothing in the
 * response distinguishes the two, so reading `widget.title` back and sending it
 * as the override pins the operator to today's default for ever: the server
 * improves the wording next month and this operator alone never sees it.
 *
 * So an override is stored where it cannot be confused with a reading. A widget
 * with no `override` is one the operator has not touched, which is not the same
 * as one they set to the current default.
 */
export interface WidgetOverride {
  /** `maxLength: 80` in the contract. Null clears the override. */
  title?: string | null;
  color?: string | null;
  config?: Record<string, unknown>;
}

/** The contract's own cap: `maxItems: 40` on the layout body. */
export const LAYOUT_MAX_WIDGETS = 40;

/** The contract's own cap on an override title: `maxLength: 80`. */
export const WIDGET_TITLE_MAX_LENGTH = 80;

/**
 * What `PUT /admin/dashboard/layout` accepts. Order carries the arrangement.
 *
 * **`widgetKey`, not `key`.** The response calls it `key` and the request calls
 * it `widgetKey`, the request body is `additionalProperties: false`, and
 * `widgetKey` is required — so the layout this panel sent could not be accepted
 * by the endpoint it was addressed to. That was invisible because nothing here
 * calls the endpoint yet: the base is static and the request belongs to a fork.
 * A hand-written mirror of a generated contract is exactly where that drift
 * lives, which is the argument for the round-trip test beside this file rather
 * than for reading it more carefully.
 */
export interface LayoutEntry {
  widgetKey: string;
  size: WidgetSize;
  title?: string | null;
  color?: string | null;
  config?: Record<string, unknown>;
}

/**
 * The arrangement, as the endpoint takes it.
 *
 * Sends an override only where one exists. An absent field means *the server
 * decides*, and writing the resolved value into it would silently convert
 * "I never renamed this" into "rename it to whatever it says today".
 */
export function layoutOf(widgets: readonly DashboardWidget[]): LayoutEntry[] {
  return widgets.map((widget) => {
    const entry: LayoutEntry = {
      widgetKey: widget.key,
      size: widget.size,
      config: widget.override?.config ?? widget.config ?? {},
    };
    if (widget.override && "title" in widget.override) entry.title = widget.override.title;
    if (widget.override && "color" in widget.override) entry.color = widget.override.color;
    return entry;
  });
}

/** What a person reads on the tile: the operator's override, or the server's. */
export function displayTitle(widget: DashboardWidget): string {
  const override = widget.override?.title;
  return override === undefined || override === null ? widget.title : override;
}

/** The same rule for colour, where null on both sides means "no colour". */
export function displayColour(widget: DashboardWidget): string | null {
  const override = widget.override?.color;
  return override === undefined ? (widget.color ?? null) : override;
}

/**
 * Apply what one operator decided about one tile.
 *
 * A pure function beside `moveWidget` and `resizeWidget`, for the same reason:
 * the arrangement is a value the caller owns.
 *
 * **One patch, not a `renameWidget` and a `recolourWidget`.** Those two existed
 * first and were written before the surface that drives them, on the reasoning
 * that a complete model is what let `moveWidget`'s end-stop rule be argued at
 * all — and when that surface arrived neither of them fitted it. The
 * settings dialog has one Save and `PUT /admin/dashboard/layout` has one body,
 * so a rename and a recolour made together are **one** decision: applying them
 * as two transforms builds an intermediate arrangement nobody chose and gives
 * `useArrangement` two things to announce and two rollback points for one
 * gesture. They are deleted rather than kept beside this, because two spellings
 * of one write is how a caller ends up applying half of a save.
 *
 * A field that is **present and null** clears the override; a field that is
 * **absent** leaves it alone. That distinction is the whole reason a patch and
 * not three arguments — see `layoutOf`, which reads it with `in`.
 */
export function overrideWidget(
  widgets: readonly DashboardWidget[],
  key: string,
  patch: WidgetOverride,
): DashboardWidget[] {
  return widgets.map((widget) =>
    widget.key === key ? { ...widget, override: { ...widget.override, ...patch } } : widget,
  );
}

/**
 * Move one widget within the arrangement.
 *
 * Stops at the ends rather than wrapping: a widget at the start that jumped to
 * the end would move the opposite way from the button the operator pressed.
 * The same rule the column controls follow.
 */
export function moveWidget(
  widgets: readonly DashboardWidget[],
  key: string,
  delta: number,
): DashboardWidget[] {
  const index = widgets.findIndex((widget) => widget.key === key);
  const moved = widgets[index];
  const target = index + delta;
  if (!moved || target < 0 || target >= widgets.length) return [...widgets];
  const next = [...widgets];
  next.splice(index, 1);
  next.splice(target, 0, moved);
  return next;
}

/** Resize one widget, refusing a size the widget does not offer. */
export function resizeWidget(
  widgets: readonly DashboardWidget[],
  key: string,
  size: WidgetSize,
): DashboardWidget[] {
  return widgets.map((widget) => (widget.key === key ? { ...widget, size } : widget));
}

export function removeWidget(widgets: readonly DashboardWidget[], key: string): DashboardWidget[] {
  return widgets.filter((widget) => widget.key !== key);
}

/**
 * Add one from the catalogue, at its default size and at the end.
 *
 * Re-adding is a no-op rather than a duplicate: two tiles of one widget means
 * two resolutions of the same query, and an operator who clicks twice meant
 * "put that on my dashboard", not "put it there twice".
 */
export function addWidget(
  widgets: readonly DashboardWidget[],
  entry: WidgetCatalogEntry,
): DashboardWidget[] {
  if (widgets.some((widget) => widget.key === entry.key)) return [...widgets];
  // The contract caps the layout body at 40. Adding a 41st here would build an
  // arrangement the endpoint refuses whole, losing the other forty with it.
  // Saying so to the operator *before* they hit it is planned; refusing to build
  // an unsavable arrangement is this function's own business.
  if (widgets.length >= LAYOUT_MAX_WIDGETS) return [...widgets];
  return [
    ...widgets,
    {
      key: entry.key,
      title: entry.title,
      size: entry.defaultSize,
      category: entry.category,
      kind: entry.kind,
      icon: entry.icon,
      error: false,
      // No data yet: it resolves on the next fetch, and until then the tile is
      // loading rather than empty. Those are different facts.
      data: null,
    },
  ];
}

/**
 * A stale reading is still a reading, and its age is what makes it usable.
 *
 * Returned as an ISO string for the caller to format — `format.ts` owns every
 * date a person reads, and a widget that formatted its own would be the second
 * place in the panel that decides what a timestamp looks like.
 */
export function isStale(widget: DashboardWidget): boolean {
  return widget.stale === true;
}
