"use client";

import { useLocale, useTranslations } from "next-intl";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DisclosureMarker } from "@/components/ui/disclosure-parts";
import { DataTableCards, type DataTableCard } from "@/components/ui/data-table-cards";
import { rowWindow, type OpenPanel } from "@/components/ui/data-table-window";
import { DISCLOSURE_CONTROL_SIZE, hitSlop } from "@/components/ui/hit-slop";
import { ErrorState } from "@/components/ui/error-state";
import { NativeSelect } from "@/components/ui/native-select";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableScroll,
} from "@/components/ui/table";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useDelayedFlag } from "@/hooks/useDelayedFlag";
import { useIsMobile, useMediaQuery } from "@/hooks/useMediaQuery";
import {
  applyColumnPreferences,
  moveColumn,
  type ColumnPreferences,
} from "@/hooks/useTablePreferences";
import type { AppError } from "@/lib/api/app-error";
import {
  isFiltered,
  nextSortDirection,
  pageCount as pageCountFor,
  sortDirectionFor,
  withPage,
  withPageSize,
  withSort,
  type ListEndpoint,
  type ListQuery,
  type ListResult,
} from "@/lib/api/list-query";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";

/**
 * One column, declared as data.
 *
 * `performance-budget` requires column definitions to live outside the render
 * rather than being rebuilt each pass, and that is not only about allocation:
 * a column array rebuilt on every render gives every memoised row a new prop
 * identity, which is the usual reason a table that "has memoisation" still
 * stutters.
 *
 * The requirement is **stable identity**, not literally module scope — and it
 * has to be, because `header` comes from the translation layer and a module
 * cannot call a hook. So:
 *
 * ```ts
 * const columns = React.useMemo(() => makeColumns(t), [t]);
 * ```
 *
 * Module scope where the headers are static; `useMemo` on the translator
 * where they are not. What is never acceptable is building the array inline
 * in the JSX.
 */
export interface DataColumn<T> {
  /** Stable, and the sort field unless `sortField` says otherwise. */
  id: string;
  /** Already translated. The base names no column. */
  header: string;
  cell: (row: T) => React.ReactNode;
  /** The `ListQuery.sort` field, when the backend calls it something else. */
  sortField?: string;
  /**
   * Intent, not capability.
   *
   * Whether a sort control is actually drawn is this **intersected with the
   * endpoint's `sortable` list**. Measured reason: Quarkino's `sort` is one
   * field from a closed enum that differs per endpoint and answers 400 to
   * anything else, and a backend may have no sort parameter at all. A column that drew its own control would offer an operator a
   * header that cannot work.
   */
  sortable?: boolean;
  /** Right-aligned and tabular, so digits line up and do not jitter on refresh. */
  numeric?: boolean;
  align?: "start" | "center" | "end";
  /**
   * Truncate, and supply what was truncated.
   *
   * Deliberately an accessor rather than a boolean: a column cannot be clipped
   * without the full value being available to the `title` and to the
   * accessibility tree. The boolean version of this prop is how a table ends
   * up with a column of ellipses nobody can read.
   */
  truncate?: (row: T) => string;
  /**
   * How the column takes space. `min` shrinks to its content, `grow` absorbs
   * the slack. Left alone, the browser decides.
   */
  width?: "auto" | "min" | "grow";
  /**
   * Marks the cell that says *which row this is*. It renders as
   * `<th scope="row">`, so a screen reader reading a cell in isolation still
   * gets the row's name. Defaults to the first column.
   */
  rowHeader?: boolean;
  /** For an actions column: the header exists for screen readers only. */
  headerHidden?: boolean;
  /**
   * The column arrives switched off, and an operator who wants it turns it on
   * once.
   *
   * **This is the answer to the identifier token**, and the reasoning is
   * worth keeping here because the field is small and the decision is not.
   * Every row of every one of ten screens in the supplied evidence carried a
   * low-contrast support code — `AREYX|277` — permanently. The need behind it
   * is real: somebody has to be able to quote a record to support. What was
   * wrong was never that there was nowhere to put it; it was that it was shown
   * to everybody, always, at the cost of a line of noise in every row.
   *
   * A value of a record is a **column**. That is what this component is for,
   * and the visibility machinery was already here — `columnPreferences` carries
   * `hidden`, the menu is drawn, and the preference persists per operator. The
   * only thing missing was a way for a column to arrive off, without which
   * every caller would have had to seed `hidden` by hand and the one who forgot
   * would ship the defect straight back. A rule only written down is a rule
   * nobody meets.
   *
   * **`hidden` is a list, so "absent from it" has to mean two different
   * things — and it does.** `hidden: undefined` is *this operator has never
   * decided*, which is when this applies; `hidden: []` is *decided, show
   * everything*, which overrides it. `ColumnVisibility` writes the complete
   * resolved list on its first toggle, so the default stops applying at exactly
   * the moment the operator expresses a view.
   *
   * **It requires `columnPreferences`**, and says so by throwing in
   * development rather than by hoping: without the menu there is no way to
   * turn the column back on, and a value nobody can reach is worse than one
   * shown too often.
   */
  defaultHidden?: boolean;
}

export interface DataTableProps<T> extends Omit<
  React.ComponentPropsWithoutRef<"section">,
  "children"
> {
  columns: readonly DataColumn<T>[];
  /**
   * What the endpoint supports. Sortability is read from here, not guessed.
   * Absent `sortable` means the endpoint does not sort, and no header offers to.
   */
  endpoint: ListEndpoint;
  /** The query that produced `result`. Owned by the caller. */
  query: ListQuery;
  onQueryChange: (query: ListQuery) => void;
  result?: ListResult<T>;
  error?: AppError | null;
  /** In flight. With a `result` already present the rows stay and dim. */
  loading?: boolean;
  rowKey: (row: T) => string;
  /** Names the table. Rendered as a visually hidden `<caption>`. */
  label: string;
  /**
   * No records at all. Required, and it must carry the action that would make
   * one — see `EmptyState`, which will not compile without it.
   */
  empty: React.ReactNode;
  /**
   * No records **matching this query**, which is a different fact and gets a
   * different answer: the next step is to widen the filter, not to create
   * something. The table picks between the two by looking at the query.
   */
  emptyFiltered?: React.ReactNode;
  onRetry?: () => void;
  pageSizes?: readonly number[];
  /** Turns on the checkbox column. Omit and the table has no selection at all. */
  selection?: DataTableSelection;
  /**
   * Which columns are shown, in what order, at what width — controlled, so the
   * caller decides where it is stored.
   *
   * Measured reason for not deciding here, re-measured later: **Quarkino**
   * has `POST /admin/saved-views/` whose `query` is an open schema, plus
   * `GET`/`PATCH /me/preferences` and a `PUT /admin/navigation/preferences`
   * carrying `pinned`/`hidden`/`order` — this shape, one axis over. **A fork may
   * have no preferences endpoint.** So it is one seam with two
   * implementations rather than a thing only some forks can do:
   * `ColumnPreferencesProvider` takes the fork's store, and
   * `localColumnPreferenceStore` is the default — `localStorage`, which is per
   * browser rather than per user, and says so rather than pretending
   * otherwise.
   */
  columnPreferences?: {
    value: ColumnPreferences;
    onChange: (next: ColumnPreferences) => void;
  };
  /**
   * Turns on the disclosure column. Omit and the table has no expandable rows
   * and pays nothing for the possibility.
   */
  expansion?: DataTableExpansion<T>;
  /** Which columns a phone's card is made of. See `DataTableCard`. */
  card?: DataTableCard;
  /** How tall the window is when virtualisation engages, in rows. */
  viewportRows?: number;
}

/**
 * Which records are selected, held **above** the query.
 *
 * That is what makes selection survive paging, which the bulk endpoint fully
 * supports: `POST /admin/bulk/{resource}` takes an explicit id array, so a set
 * gathered across four pages is exactly as sendable as one gathered from one.
 * The table therefore never clears it on a page change — losing a selection
 * an operator spent two minutes building is the thing this design is avoiding.
 *
 * A `Set` rather than an array because membership is tested once per row per
 * render, and a hundred-row page turns an array into a hundred linear scans.
 */
export interface DataTableSelection {
  selected: ReadonlySet<string>;
  onChange: (selected: ReadonlySet<string>) => void;
  /**
   * A record this operator may not act on is not selectable.
   *
   * Client-side RBAC is UX, not security — the point is not to stop them, it
   * is to not offer a checkbox whose action the server will refuse, and then
   * report that refusal as if something went wrong.
   */
  selectable?: (id: string, row: unknown) => boolean;
}

/**
 * A row that opens into more of the same record — its children, with a header
 * and columns of their own.
 *
 * Controlled, and a `Set` rather than one id, because the case this exists for
 * is **comparison across parents**: which parent has a child in this state,
 * which has none. Closing one to open the next answers that one parent at a
 * time, which is what a record page already does and does better. A caller who
 * wants accordion behaviour restricts the set on the way in —
 * `onChange={(next) => setOpen(new Set([...next].slice(-1)))}` — and the
 * component does not decide it for them.
 */
export interface DataTableExpansion<T> {
  expanded: ReadonlySet<string>;
  onChange: (expanded: ReadonlySet<string>) => void;
  /**
   * What an open row discloses. Stable identity, for the reason `columns`
   * carries the same requirement: rows are memoised, and an arrow written
   * inline gives every one of them a new prop on every render.
   *
   * Its five states belong to the caller, through `Section`. A panel that
   * fetches is a region that loads, empties, fails and retries, and a second
   * five-state machine here beside the one `Section` already carries is how a
   * panel comes to look different on every screen.
   */
  render: (row: T, id: string) => React.ReactNode;
  /**
   * A record with nothing under it gets no control at all.
   *
   * The rule `selectable` follows, for the same reason: a disclosure that
   * opens an empty box is a promise the row could not keep, and an operator
   * who presses two of them learns to distrust the rest.
   */
  expandable?: (id: string, row: T) => boolean;
}

/** The actions column: last, and headed only for a screen reader. */
function isPinnedEnd<T>(columns: readonly DataColumn<T>[], index: number): boolean {
  return index > 0 && index === columns.length - 1 && Boolean(columns[index]?.headerHidden);
}

const DEFAULT_PAGE_SIZES = [10, 25, 50, 100] as const;

const alignClass = { start: "text-start", center: "text-center", end: "text-end" } as const;

/**
 * Compact, and no toggle.
 *
 * `ui` settles this: *"Table rows are compact by default. Generous padding on
 * a 200-row list is hostile"* — and, in the same breath, *"offer a density
 * toggle only if operators ask. Do not ship two of everything on spec."*
 * Nobody has asked, so there is one density and it is the tight one. Cell
 * padding went from `py-3.5` to `py-2.5`, taking 8px off every row.
 *
 * The number here is a **starting guess and nothing more**, because the real
 * height depends on what is in the cells: measured with a status chip in one
 * column, a row comes out at 44.5px rather than the 40 the padding and line
 * height alone would give. Virtualisation needs the true figure — a guess one
 * pixel out drifts by four thousand pixels over four thousand rows — so it is
 * measured once from the DOM and this is only what the first paint assumes.
 *
 * That a fixed height exists at all is what makes windowing thirty lines
 * instead of a dependency, and it is also why `ui` says a cell truncates
 * rather than wrapping to three lines.
 */
const ROW_HEIGHT = 40;

/**
 * Below this, windowing is pure overhead plus a class of bug.
 *
 * `performance-budget` says virtualise past roughly a hundred visible rows.
 * Paging is already server-side, so a page is normally 10–100 and this never
 * engages; it is here for the caller who asks for a large page, and for a fork
 * that adds infinite scroll later.
 */
export const VIRTUALISE_ABOVE = 100;

/** Rows rendered beyond the viewport, so a fast scroll does not show a gap. */
const OVERSCAN = 6;

/** How tall the window is, in rows, when virtualisation engages. */
const DEFAULT_VIEWPORT_ROWS = 14;

/** For a column that somehow has no measured width when the map is seeded. */
const FALLBACK_COLUMN_WIDTH = 160;
const SELECT_COLUMN_WIDTH = 48;
const EXPAND_COLUMN_WIDTH = 48;

/**
 * A page of records from a server, and every state that page can be in.
 *
 * **It does not fetch.** It takes a `ListQuery`, a `ListResult` and an
 * `AppError`, and the caller wires `useList`. That is what lets one component
 * run against the real backend, against the fixture transport and inside a
 * catalogue cell without knowing the difference — and it is the phase-3
 * boundary doing its job: nothing here knows which product answered.
 *
 * **Nothing is sorted or paged in the browser.** Not as a style preference: a
 * client-side sort over one page is *wrong the moment page 2 exists*, and it
 * looks like it works, which is worse than an obvious bug.
 */
export function DataTable<T>({
  columns,
  endpoint,
  query,
  onQueryChange,
  result,
  error,
  loading,
  rowKey,
  label,
  empty,
  emptyFiltered,
  onRetry,
  pageSizes = DEFAULT_PAGE_SIZES,
  selection,
  expansion,
  columnPreferences,
  card,
  viewportRows = DEFAULT_VIEWPORT_ROWS,
  className,
  ...props
}: DataTableProps<T>) {
  const t = useTranslations("tables.data");

  assertSortableColumns(columns, endpoint);
  assertReachableDefaultHidden(columns, Boolean(columnPreferences));

  // Memoised so the per-page selection work below is not redone on every
  // scroll: `result?.items ?? []` produces a fresh array whenever the result
  // is absent, and an unstable `rows` makes every memo keyed on it useless.
  const items = result?.items;
  const rows = React.useMemo(() => items ?? [], [items]);
  const state = error ? "error" : loading && !result ? "loading" : rows.length ? "ready" : "empty";

  // A refetch over rows already on screen is `loading-and-feedback`'s inline
  // case: the stale page stays readable and dims, because it is very nearly
  // right and replacing it with a skeleton destroys what the operator came for.
  const refreshing = Boolean(loading && result);
  const showRefreshing = useDelayedFlag(refreshing);

  // The server's page size is the authority. A table that keeps believing its
  // own request paginates against a page size that does not exist — a server
  // that caps 500 at 100 says so in the response.
  const pageSize = result?.pageSize ?? query.pageSize;
  const total = result?.total ?? 0;
  const page = result?.page ?? query.page;
  const pageCount = pageCountFor(total, pageSize);
  /**
   * Nothing to page through and no smaller size to choose: every row is here.
   * A list that has every row in hand (`capped`) has no pages at all, and a
   * short one on its first page would offer a bar whose every control does
   * nothing. The bar comes back as soon as there is a second page.
   */
  const fitsOnOnePage =
    result !== undefined &&
    page === 1 &&
    !result.hasMore &&
    (endpoint.pagination === "capped" || total <= Math.min(...pageSizes));

  const sortOf = React.useCallback(
    (column: DataColumn<T>) => sortDirectionFor(query, column.sortField ?? column.id),
    [query],
  );

  const canSort = React.useCallback(
    (column: DataColumn<T>) =>
      Boolean(column.sortable && endpoint.sortable?.includes(column.sortField ?? column.id)),
    [endpoint.sortable],
  );

  /** The cycle and the page reset both live in `withSort`, so every list screen gets them. */
  const toggleSort = (column: DataColumn<T>) => {
    const field = column.sortField ?? column.id;
    onQueryChange(withSort(query, field, nextSortDirection(sortOf(column))));
  };

  /**
   * Stable forever, reading the current selection through a ref.
   *
   * Three versions of this were measured, because the first two looked right:
   *
   * | dependencies | row renders for one toggle over 26 rows |
   * |---|---|
   * | `[selection]` | **52** — every row twice, under StrictMode |
   * | `[selection.selected, selection.onChange]` | **52** |
   * | ref, `[]` | **2** — the toggled row, twice |
   *
   * The second one is the instructive failure. It fixes the inline-object
   * problem `performance-budget` warns about — a caller writing
   * `selection={{ selected, onChange }}` hands a new object every render — and
   * it still misses, because `selected` is a `Set` that is *replaced on every
   * toggle*. Any callback that closes over the selection in order to extend it
   * is new whenever the selection changes, which is exactly when it is used.
   *
   * So it reads the latest selection at call time instead of capturing it at
   * render time. The ref is updated in an effect rather than during render;
   * effects flush before the next interaction, so the handler never sees a
   * stale set.
   */
  const latestSelection = React.useRef(selection);
  React.useEffect(() => {
    latestSelection.current = selection;
  });
  const selectedIds = selection?.selected;
  const selectable = selection?.selectable;
  const onToggleRow = React.useCallback((id: string, checked: boolean) => {
    const current = latestSelection.current;
    if (!current) return;
    const next = new Set(current.selected);
    if (checked) next.add(id);
    else next.delete(id);
    current.onChange(next);
  }, []);
  const selectRowLabel = t("select-row");

  /**
   * The same shape as `onToggleRow` above, and stable for the same measured
   * reason: `expanded` is a `Set` that is replaced on every toggle, so any
   * callback that closes over it to extend it is new exactly when it is used,
   * and every memoised row re-renders.
   */
  const latestExpansion = React.useRef(expansion);
  React.useEffect(() => {
    latestExpansion.current = expansion;
  });
  const expandedIds = expansion?.expanded;
  const expandable = expansion?.expandable;
  const renderExpanded = expansion?.render;
  const onToggleExpanded = React.useCallback((id: string, open: boolean) => {
    const current = latestExpansion.current;
    if (!current) return;
    const next = new Set(current.expanded);
    if (open) next.add(id);
    else next.delete(id);
    current.onChange(next);
  }, []);
  const expandLabel = t("expand-row");
  const collapseLabel = t("collapse-row");
  /** Namespaces `aria-controls` so two tables on one page cannot collide. */
  const panelPrefix = React.useId();

  /**
   * Resizing one column captures every column's current width, once.
   *
   * Without it, the first drag snaps every other column to a fallback, because
   * fixed layout has no widths for them and divides the remainder equally —
   * the operator drags one edge and the whole table jumps. Seeding from what
   * is already on screen means the first drag changes exactly the column under
   * the pointer.
   */
  const onResizeColumn = React.useCallback(
    (id: string, next: number) => {
      const preferences = columnPreferences;
      if (!preferences) return;
      const seeded: Record<string, number> = {};
      const cells = head.current?.querySelectorAll<HTMLTableCellElement>("th[data-column]");
      cells?.forEach((cell) => {
        const columnId = cell.dataset.column;
        if (columnId) seeded[columnId] = Math.round(cell.getBoundingClientRect().width);
      });
      preferences.onChange({
        ...preferences.value,
        widths: { ...seeded, ...preferences.value.widths, [id]: next },
      });
    },
    [columnPreferences],
  );

  /**
   * Which of this page's rows can be selected, computed once per page.
   *
   * It used to be computed inline, which meant mapping and filtering the whole
   * page on **every render** — including every scroll event, since the window
   * position is state. Virtualisation had brought the *rendering* down to 26
   * rows while this quietly stayed O(page).
   *
   * The memo is only as good as the stability of `rowKey` and `selectable`,
   * which is why both are documented as needing a stable identity. That is the
   * same requirement `columns` carries and for the same reason.
   */
  const selectableIds = React.useMemo(
    () =>
      selection
        ? rows.map(rowKey).filter((id, index) => selectable?.(id, rows[index]) ?? true)
        : [],
    // `selection` itself is deliberately absent: it is an object callers write
    // inline, and depending on it would defeat the memo on every render.
    [rows, rowKey, selectable, selection],
  );
  const selectedOnPage = React.useMemo(
    () => (selectedIds ? selectableIds.filter((id) => selectedIds.has(id)).length : 0),
    [selectableIds, selectedIds],
  );

  // Indeterminate is not decoration: without it a header checkbox showing
  // "unchecked" over a half-selected page is telling the operator something
  // untrue about what a click will do.
  const headerChecked: boolean | "indeterminate" =
    selectableIds.length > 0 && selectedOnPage === selectableIds.length
      ? true
      : selectedOnPage > 0
        ? "indeterminate"
        : false;

  /** The columns as this operator arranged them. */
  const preferenceValue = columnPreferences?.value;
  const shown = React.useMemo(
    () => (preferenceValue ? applyColumnPreferences(columns, preferenceValue) : [...columns]),
    [columns, preferenceValue],
  );

  /* ---- Virtualisation ---------------------------------------------------
     Hand-rolled rather than a dependency, because at a fixed row height this
     is arithmetic: which rows the scroll position puts in view, plus a spacer
     row above and below so the scrollbar stays honest about the full height.
     `performance-budget`'s first question about a dependency is whether it is
     ten lines of our own code, and at a fixed height it nearly is. */
  const head = React.useRef<HTMLTableRowElement>(null);
  const [scrollTop, setScrollTop] = React.useState(0);
  const [rowHeight, setRowHeight] = React.useState(ROW_HEIGHT);
  const body = React.useRef<HTMLTableSectionElement>(null);

  const virtualise = rows.length > VIRTUALISE_ABOVE;

  /**
   * Every open panel's height, cached by row id.
   *
   * A `ResizeObserver` rather than a measurement in an effect, because the
   * thing that changes a panel's height is usually **not** a render of this
   * component: the panel's content is the caller's, and its five states resolve
   * on their own clock — a skeleton becoming a table adds a hundred pixels
   * without `DataTable` hearing about it. An effect keyed on the window would
   * be told about every change except the one that matters.
   *
   * Entries are kept after a row closes or scrolls out, deliberately. A closed
   * row contributes nothing — the arithmetic only reads ids that are open — and
   * a row scrolled out of the window has been unmounted with its measurement
   * still true, which is what lets the spacer above stand in for it at the
   * right height.
   */
  const [panelHeights, setPanelHeights] = React.useState<Record<string, number>>({});
  const panelObserver = React.useRef<ResizeObserver | null>(null);
  const observePanel = React.useCallback((node: HTMLTableRowElement | null) => {
    if (!node || typeof ResizeObserver === "undefined") return;
    // Created on the first panel rather than in an effect: refs attach during
    // the commit and the parent's effects run after them, so an observer built
    // in an effect would miss every panel present on the first paint.
    panelObserver.current ??= new ResizeObserver((entries) => {
      setPanelHeights((current) => {
        let next = current;
        for (const entry of entries) {
          const id = (entry.target as HTMLElement).dataset.expansion;
          if (!id) continue;
          const height = entry.borderBoxSize?.[0]?.blockSize ?? entry.contentRect.height;
          if (Math.abs((current[id] ?? 0) - height) <= 0.5) continue;
          if (next === current) next = { ...current };
          next[id] = height;
        }
        return next;
      });
    });
    const observer = panelObserver.current;
    observer.observe(node);
    return () => observer.unobserve(node);
  }, []);
  React.useEffect(
    () => () => {
      panelObserver.current?.disconnect();
      panelObserver.current = null;
    },
    [],
  );

  /**
   * The open rows as indices, which is what the window arithmetic speaks.
   *
   * O(page) and memoised, for the reason `selectableIds` above is: it used to
   * be the kind of work that quietly stayed proportional to the page while the
   * rendering had come down to twenty-six rows. It runs when the page changes,
   * when a row is opened or closed, or when a panel resizes — never on a
   * scroll.
   */
  const panels = React.useMemo<OpenPanel[]>(() => {
    if (!virtualise || !expandedIds?.size) return [];
    const list: OpenPanel[] = [];
    rows.forEach((row, index) => {
      const id = rowKey(row);
      if (!expandedIds.has(id)) return;
      if (expandable && !expandable(id, row)) return;
      const height = panelHeights[id];
      if (height) list.push({ index, height });
    });
    return list;
  }, [virtualise, rows, rowKey, expandedIds, expandable, panelHeights]);

  const view = rowWindow({
    rowCount: rows.length,
    rowHeight,
    scrollTop,
    viewportRows,
    overscan: OVERSCAN,
    panels,
  });

  // The constant is a guess; this is the fact. One pixel of error per row is
  // four thousand pixels of drift over four thousand rows, which shows up as
  // a scrollbar that runs out before the rows do.
  React.useLayoutEffect(() => {
    if (!virtualise) return;
    const first = body.current?.querySelector("tr[data-row]");
    if (!first) return;
    const measured = first.getBoundingClientRect().height;
    if (measured > 0 && Math.abs(measured - rowHeight) > 0.5) setRowHeight(measured);
  }, [virtualise, rowHeight, shown.length]);

  const windowStart = virtualise ? view.start : 0;
  const windowEnd = virtualise ? view.end : rows.length;
  const windowed = virtualise ? rows.slice(windowStart, windowEnd) : rows;

  /**
   * How much target the disclosure control grows to under a finger.
   *
   * Computed here rather than per row: the row is memoised on stable props,
   * and a `useMediaQuery` inside it would be one subscription per row and a
   * new one every time the window moved.
   */
  const mobile = useIsMobile();
  const coarse = useMediaQuery("(pointer: coarse)");
  const disclosureSlop = coarse ? hitSlop(DISCLOSURE_CONTROL_SIZE) : 0;

  if (state === "error" && error) {
    return (
      <section {...props} className={className}>
        {error.status === 403 ? (
          // Trying again would be refused again, so this one offers no retry.
          <ErrorState kind="forbidden" message={error.message} requestId={error.requestId} />
        ) : (
          <ErrorState message={error.message} requestId={error.requestId} onRetry={onRetry} />
        )}
      </section>
    );
  }

  if (state === "empty") {
    return (
      <section {...props} className={className}>
        {isFiltered(query) ? (emptyFiltered ?? empty) : empty}
      </section>
    );
  }

  const headerIndex = Math.max(
    0,
    shown.findIndex((column) => column.rowHeader),
  );

  /** Adds or removes this page's selectable ids, leaving other pages' alone. */
  const togglePage = (checked: boolean) => {
    if (!selection) return;
    const next = new Set(selection.selected);
    for (const id of selectableIds) {
      if (checked) next.add(id);
      else next.delete(id);
    }
    selection.onChange(next);
  };

  const colCount = shown.length + (selection ? 1 : 0) + (expansion ? 1 : 0);
  const widths = columnPreferences?.value.widths;
  const hasWidths = Boolean(widths && Object.keys(widths).length > 0);

  /**
   * The table's own width, once any column has one.
   *
   * `table-layout: fixed` only binds column widths when the **table** has a
   * definite width — measured the hard way: with `min-w-full` and an automatic
   * width, a `<col style="width:200px">` rendered at 87px and setting it to
   * 400 changed nothing. Give the table an explicit total and the same col
   * width is honoured exactly.
   *
   * Inline, so it beats `min-w-full` from the class. A total wider than the
   * container is the correct outcome and scrolls inside `TableScroll`; the
   * page body still never scrolls sideways.
   */
  const totalWidth = hasWidths
    ? shown.reduce((sum, column) => sum + (widths?.[column.id] ?? FALLBACK_COLUMN_WIDTH), 0) +
      (selection ? SELECT_COLUMN_WIDTH : 0) +
      (expansion ? EXPAND_COLUMN_WIDTH : 0)
    : undefined;

  return (
    <section
      aria-busy={loading || undefined}
      {...props}
      className={cn("flex flex-col gap-4", className)}
    >
      {!mobile && columnPreferences && (
        <ColumnControls
          columns={columns}
          preferences={columnPreferences.value}
          onChange={columnPreferences.onChange}
          lockedId={columns[0]?.id}
        />
      )}

      {mobile ? (
        <>
          <CardControls
            columns={shown.filter(canSort)}
            query={query}
            disabled={state === "loading"}
            onQueryChange={onQueryChange}
            selectPage={
              selection && {
                checked: headerChecked,
                disabled: state === "loading" || selectableIds.length === 0,
                onChange: togglePage,
              }
            }
          />
          <DataTableCards<T>
            columns={shown}
            headerIndex={headerIndex}
            rows={rows}
            rowKey={rowKey}
            label={label}
            card={card}
            loading={state === "loading"}
            placeholders={Math.min(pageSize, 8)}
            dimmed={showRefreshing}
            selection={
              selection && {
                selected: selection.selected,
                selectable: (id: string, row: T) => selection.selectable?.(id, row) ?? true,
                onToggle: onToggleRow,
                label: selectRowLabel,
              }
            }
            expansion={
              expansion && {
                expanded: expansion.expanded,
                expandable: (id: string, row: T) => expansion.expandable?.(id, row) ?? true,
                panelId: (id) => `${panelPrefix}-${id}`,
                render: expansion.render,
                control: (id, open) => (
                  <DisclosureButton
                    expanded={open}
                    panelId={`${panelPrefix}-${id}`}
                    label={open ? collapseLabel : expandLabel}
                    slop={disclosureSlop}
                    onClick={() => onToggleExpanded(id, !open)}
                  />
                ),
              }
            }
          />
        </>
      ) : (
        <TableScroll
          framed
          pinFirstColumn
          label={label}
          // Focusable so the window can be scrolled from the keyboard. Windowing
          // means an unrendered row cannot be tabbed to — that is inherent, not
          // an omission — so the container itself has to be reachable, and
          // `aria-rowcount` below keeps the count honest about what is missing.
          focusable={virtualise}
          onScroll={
            virtualise
              ? (event) => setScrollTop((event.target as HTMLDivElement).scrollTop)
              : undefined
          }
          style={virtualise ? { maxHeight: viewportRows * rowHeight } : undefined}
          className={cn(
            // A pinned cell is filled so the rows scrolling under it do not show
            // through; a selected row's pinned cell takes the selection's fill.
            "[&_tbody_tr[data-selected]>*:first-child]:bg-primary-subtle",
            virtualise && "focus-visible:outline-ring overflow-y-auto focus-visible:outline-2",
          )}
        >
          <Table
            // `DataTable` owns every row's geometry — the virtualiser measures it —
            // so the primitive's default styling stays out of it.
            unstyled
            style={totalWidth ? { width: totalWidth, minWidth: totalWidth } : undefined}
            className={cn(
              "transition-opacity",
              showRefreshing && "opacity-60",
              hasWidths && "table-fixed",
            )}
            // The DOM holds a window; this says how many rows there really are,
            // so a screen reader is told "row 40 of 4,000" rather than
            // "row 40 of 40". The header counts as a row, hence the +1.
            aria-rowcount={virtualise ? rows.length + 1 : undefined}
          >
            {/* A caption names the table for a screen reader listing the page's
              tables, and unlike aria-label it survives being copied out. */}
            <caption className="sr-only">{label}</caption>

            {/* Widths go on `<col>` rather than on `<th>`, and the table switches
              to fixed layout **only once a width exists**.
              Measured, because the first version left the layout automatic on
              the theory that a `col` width is respected either way: it is not.
              Resizing wrote 103px, the stored preference said 103px, and the
              column rendered at 87 — automatic layout treats a col width as a
              suggestion and rebalances against the content. Fixed layout is
              what makes the number mean something, and a table nobody has
              resized never enters it. */}
            {hasWidths && (
              <colgroup>
                {expansion && <col />}
                {selection && <col />}
                {shown.map((column) => (
                  <col
                    key={column.id}
                    style={widths?.[column.id] ? { width: widths[column.id] } : undefined}
                  />
                ))}
              </colgroup>
            )}

            <TableHeader className={cn("bg-surface-raised", virtualise && "z-raised sticky top-0")}>
              <TableRow
                ref={head}
                aria-rowindex={virtualise ? 1 : undefined}
                className="border-border border-b"
              >
                {expansion && (
                  // The column exists for a screen reader listing the header
                  // row; a visible heading over a chevron would name the
                  // control rather than the column.
                  <TableHead scope="col" className="w-px px-2 py-2.5">
                    <span className="sr-only">{t("expansion")}</span>
                  </TableHead>
                )}
                {selection && (
                  <TableHead scope="col" className="w-px px-4 py-2.5">
                    <Checkbox
                      checked={headerChecked}
                      disabled={state === "loading" || selectableIds.length === 0}
                      onCheckedChange={(checked) => togglePage(checked === true)}
                      aria-label={t("select-page")}
                    />
                  </TableHead>
                )}
                {shown.map((column, index) => {
                  const dir = sortOf(column);
                  const sortable = canSort(column);
                  return (
                    <TableHead
                      key={column.id}
                      data-column={column.id}
                      aria-sort={
                        !sortable
                          ? undefined
                          : dir === "asc"
                            ? "ascending"
                            : dir === "desc"
                              ? "descending"
                              : "none"
                      }
                      className={cn(
                        "text-theme-xs text-foreground-subtle relative px-4 py-2.5 font-medium",
                        alignClass[column.align ?? (column.numeric ? "end" : "start")],
                        column.width === "min" && "w-px whitespace-nowrap",
                        isPinnedEnd(shown, index) && "bg-surface-raised z-raised sticky end-0",
                        column.width === "grow" && "w-full",
                      )}
                    >
                      {column.headerHidden ? (
                        <span className="sr-only">{column.header}</span>
                      ) : sortable ? (
                        <button
                          type="button"
                          onClick={() => toggleSort(column)}
                          disabled={state === "loading"}
                          // `tap-area`: 18px tall in a header row, and a finger
                          // needs 44. It sorts rather than writes, so it
                          // may reach over the row below.
                          className="focus-visible:outline-ring hover:text-foreground rounded-item tap-area inline-flex items-center gap-1 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed"
                        >
                          {column.header}
                          <SortGlyph dir={dir} />
                          {/* What pressing it will do. `aria-sort` on the cell
                            says where it is now; this says where it goes. */}
                          <span className="sr-only">
                            {dir === "asc"
                              ? t("sort-desc")
                              : dir === "desc"
                                ? t("sort-clear")
                                : t("sort-asc")}
                          </span>
                        </button>
                      ) : (
                        column.header
                      )}
                      {columnPreferences && !column.headerHidden && (
                        <ResizeGrip
                          label={t("resize", { column: column.header })}
                          width={widths?.[column.id]}
                          onResize={(next) => onResizeColumn(column.id, next)}
                        />
                      )}
                    </TableHead>
                  );
                })}
              </TableRow>
            </TableHeader>

            <TableBody ref={body}>
              {state === "loading" ? (
                // Shaped like the content: the real column count, the real
                // alignment, the real row height. A grey block would only say
                // that something is missing.
                Array.from({ length: Math.min(pageSize, 8) }, (_, row) => (
                  <TableRow key={row} className="border-border border-b last:border-0">
                    {expansion && (
                      // The size the control is drawn at, not a size that looks
                      // about right: `loading-and-feedback` asks a skeleton to
                      // occupy the same space as the content, and a 28px
                      // placeholder over a 24px control moves every row 4px when
                      // the page arrives.
                      <TableCell className="w-px px-2 py-2.5">
                        <Skeleton className="rounded-item h-6 w-6" />
                      </TableCell>
                    )}
                    {selection && (
                      <TableCell className="w-px px-4 py-2.5">
                        <Skeleton className="rounded-item h-5 w-5" />
                      </TableCell>
                    )}
                    {shown.map((column) => (
                      <TableCell key={column.id} className="px-4 py-2.5">
                        <Skeleton
                          className={cn("h-4", column.numeric ? "ms-auto w-16" : "w-full max-w-40")}
                        />
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              ) : (
                <>
                  {/* Spacers hold the scrollbar honest about the rows that are
                    not in the DOM. Hidden from assistive technology, which is
                    reading `aria-rowindex` instead. */}
                  {virtualise && view.before > 0 && (
                    <tr aria-hidden="true" style={{ height: view.before }}>
                      <td colSpan={colCount} />
                    </tr>
                  )}
                  {windowed.map((row, index) => {
                    const id = rowKey(row);
                    return (
                      <DataTableRow
                        key={id}
                        id={id}
                        row={row}
                        columns={shown}
                        headerIndex={headerIndex}
                        showCheckbox={Boolean(selection)}
                        selectable={selection ? (selection.selectable?.(id, row) ?? true) : false}
                        selected={selection ? selection.selected.has(id) : false}
                        onToggle={onToggleRow}
                        selectLabel={selectRowLabel}
                        rowIndex={virtualise ? windowStart + index + 2 : undefined}
                        showDisclosure={Boolean(expansion)}
                        expandable={expansion ? (expandable?.(id, row) ?? true) : false}
                        expanded={expandedIds?.has(id) ?? false}
                        onToggleExpanded={onToggleExpanded}
                        renderExpanded={renderExpanded}
                        expandLabel={expandLabel}
                        collapseLabel={collapseLabel}
                        panelId={`${panelPrefix}-${id}`}
                        colCount={colCount}
                        disclosureSlop={disclosureSlop}
                        observePanel={virtualise ? observePanel : undefined}
                      />
                    );
                  })}
                  {virtualise && view.after > 0 && (
                    <tr aria-hidden="true" style={{ height: view.after }}>
                      <td colSpan={colCount} />
                    </tr>
                  )}
                </>
              )}
            </TableBody>
          </Table>
        </TableScroll>
      )}

      {!fitsOnOnePage && (
        <Pager
          page={page}
          pageCount={pageCount}
          pageSize={pageSize}
          total={total}
          pageSizes={pageSizes}
          busy={state === "loading"}
          refreshing={showRefreshing}
          onPage={(next) => onQueryChange(withPage(query, next))}
          onPageSize={(next) => onQueryChange(withPageSize(query, next))}
        />
      )}
    </section>
  );
}

/**
 * A `sortable` column naming a field the endpoint does not sort by.
 *
 * The distinction matters, and it is the one `data-layer` already draws. An
 * endpoint with **no** `sortable` list does not sort — that is a fact about
 * the backend, and intersecting it away is the
 * designed behaviour rather than an error. But an endpoint that *does* list
 * its fields and does not list this one is a wiring mistake: a typo, or a
 * field name that moved. That throws in development and is dropped in
 * production, because a developer should find out immediately and an operator
 * mid-task should get their records.
 */
function assertReachableDefaultHidden<T>(
  columns: readonly DataColumn<T>[],
  hasPreferences: boolean,
) {
  if (process.env.NODE_ENV === "production" || hasPreferences) return;
  const stranded = columns.filter((column) => column.defaultHidden).map((column) => column.id);
  if (stranded.length) {
    throw new Error(
      `<DataTable> has defaultHidden column(s) with no columnPreferences: ${stranded.join(", ")}. ` +
        `Without the visibility menu there is nothing that can turn them back on.`,
    );
  }
}

function assertSortableColumns<T>(columns: readonly DataColumn<T>[], endpoint: ListEndpoint) {
  if (process.env.NODE_ENV === "production" || !endpoint.sortable) return;
  const unknown = columns
    .filter((column) => column.sortable)
    .map((column) => column.sortField ?? column.id)
    .filter((field) => !endpoint.sortable!.includes(field));
  if (unknown.length) {
    throw new Error(
      `<DataTable> has sortable column(s) the endpoint will not sort by: ${unknown.join(", ")}. ` +
        `It accepts: ${endpoint.sortable.join(", ")}.`,
    );
  }
}

/**
 * Ascending, descending, or sortable-but-unsorted.
 *
 * The unsorted state is drawn faintly rather than left blank: a header that
 * only reveals it can be sorted once you have sorted it is a control nobody
 * discovers. Not mirrored in RTL — up and down are not reading directions.
 */
function SortGlyph({ dir }: { dir?: "asc" | "desc" }) {
  return (
    <svg
      className={cn("h-3 w-3 shrink-0", !dir && "opacity-40")}
      viewBox="0 0 12 12"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {dir !== "desc" && <path d="M6 9.5V2.5M3.2 5.3 6 2.5l2.8 2.8" />}
      {dir !== "asc" && <path d="M6 2.5v7M3.2 6.7 6 9.5l2.8-2.8" />}
    </svg>
  );
}

/**
 * What the header row does, for a list that has no header row: the order, and
 * every record on the page at once.
 */
function CardControls<T>({
  columns,
  query,
  disabled,
  onQueryChange,
  selectPage,
}: {
  columns: readonly DataColumn<T>[];
  query: ListQuery;
  disabled: boolean;
  onQueryChange: (query: ListQuery) => void;
  selectPage?: {
    checked: boolean | "indeterminate";
    disabled: boolean;
    onChange: (checked: boolean) => void;
  };
}) {
  const t = useTranslations("tables.data");
  if (columns.length === 0 && !selectPage) return null;
  const fieldOf = (column: DataColumn<T>) => column.sortField ?? column.id;
  const sorted = columns.find((column) => sortDirectionFor(query, fieldOf(column)));
  const value = sorted ? `${fieldOf(sorted)}:${sortDirectionFor(query, fieldOf(sorted))}` : "";

  return (
    <div className="flex items-center gap-3">
      {selectPage && (
        <Checkbox
          checked={selectPage.checked}
          disabled={selectPage.disabled}
          onCheckedChange={(checked) => selectPage.onChange(checked === true)}
          aria-label={t("select-page")}
        />
      )}
      {columns.length > 0 && (
        <NativeSelect
          aria-label={t("sort-by")}
          value={value}
          disabled={disabled}
          onChange={(event) => {
            const chosen = event.target.value;
            const split = chosen.lastIndexOf(":");
            if (split < 0) {
              if (sorted) onQueryChange(withSort(query, fieldOf(sorted), undefined));
              return;
            }
            onQueryChange(
              withSort(
                query,
                chosen.slice(0, split),
                chosen.slice(split + 1) === "desc" ? "desc" : "asc",
              ),
            );
          }}
          className="w-auto max-w-full"
        >
          <option value="">{t("sort-none")}</option>
          {columns.map((column) => (
            <React.Fragment key={column.id}>
              <option value={`${fieldOf(column)}:asc`}>
                {t("sort-option-asc", { column: column.header })}
              </option>
              <option value={`${fieldOf(column)}:desc`}>
                {t("sort-option-desc", { column: column.header })}
              </option>
            </React.Fragment>
          ))}
        </NativeSelect>
      )}
    </div>
  );
}

interface PagerProps {
  page: number;
  pageCount: number;
  pageSize: number;
  total: number;
  pageSizes: readonly number[];
  busy: boolean;
  refreshing: boolean;
  onPage: (page: number) => void;
  onPageSize: (size: number) => void;
}

/**
 * The pager, and the focus problem it exists to solve.
 *
 * Paging with the keyboard normally loses focus at the ends: you press Next
 * until the button disables itself, and the browser drops focus to the top of
 * the document — so the operator's next Tab starts the page again. So when the
 * control that had focus becomes disabled, focus moves to its sibling, and the
 * new page is announced through a polite live region rather than by moving the
 * keyboard into the table.
 */
function Pager({
  page,
  pageCount,
  pageSize,
  total,
  pageSizes,
  busy,
  refreshing,
  onPage,
  onPageSize,
}: PagerProps) {
  const t = useTranslations("tables.data");
  const locale = useLocale();
  const previous = React.useRef<HTMLButtonElement>(null);
  const next = React.useRef<HTMLButtonElement>(null);

  const atStart = page <= 1;
  const atEnd = page >= pageCount;

  /**
   * Which control to rescue focus to, decided **at click time**.
   *
   * The obvious version — look at `document.activeElement` in an effect and
   * see whether it is now disabled — cannot work, and it took watching it fail
   * to see why: the browser blurs a focused element the instant it becomes
   * disabled, which happens during the commit, so by the time an effect runs
   * `activeElement` is already `body` and there is nothing left to recognise.
   *
   * At click time we already know: pressing Next on the second-to-last page
   * will disable Next. So the decision is made there and carried out when the
   * page actually lands.
   */
  const rescue = React.useRef<"previous" | "next" | null>(null);

  React.useEffect(() => {
    const target = rescue.current;
    if (!target) return;
    rescue.current = null;
    // A one-page list disables both; `.focus()` on a disabled button is a
    // no-op and focus stays where the browser put it. There is no better
    // target to invent.
    (target === "previous" ? previous : next).current?.focus();
  }, [page, atStart, atEnd]);

  const sizeId = React.useId();

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <label htmlFor={sizeId} className="text-theme-xs text-foreground-subtle">
          {t("page-size")}
        </label>
        <NativeSelect
          id={sizeId}
          value={pageSize}
          disabled={busy}
          onChange={(event) => onPageSize(Number(event.target.value))}
          className="h-9 w-auto py-0 ps-3 pe-9 text-sm"
        >
          {/* The server's cap may not be on the list; show it so the control
              does not silently disagree with the table above it. */}
          {[...new Set([...pageSizes, pageSize])]
            .sort((a, b) => a - b)
            .map((size) => (
              <option key={size} value={size}>
                {formatNumber(size, { locale })}
              </option>
            ))}
        </NativeSelect>
        {refreshing && <Spinner size="sm" className="text-foreground-subtle" />}
      </div>

      <div className="flex items-center gap-3">
        <p className="text-theme-xs text-foreground-subtle tabular-nums">
          {t("page-of", { page, pages: pageCount })} · {t("record-count", { count: total })}
        </p>
        <div className="flex items-center gap-2">
          <PageButton
            ref={previous}
            disabled={atStart || busy}
            onClick={() => {
              if (page - 1 <= 1) rescue.current = "next";
              onPage(page - 1);
            }}
          >
            <Chevron back />
            <span className="sr-only">{t("previous")}</span>
          </PageButton>
          {pagesAround(page, pageCount).map((number, index) =>
            number === null ? (
              <span
                key={`gap-${index}`}
                aria-hidden="true"
                className="text-foreground-subtle w-4 text-center"
              >
                …
              </span>
            ) : (
              <PageButton
                key={number}
                aria-current={number === page ? "page" : undefined}
                aria-label={t("go-to-page", { page: number })}
                disabled={busy}
                onClick={() => number !== page && onPage(number)}
                className={cn(
                  "text-theme-xs tabular-nums",
                  number === page && "border-primary bg-primary-subtle text-primary",
                )}
              >
                {formatNumber(number, { locale })}
              </PageButton>
            ),
          )}
          <PageButton
            ref={next}
            disabled={atEnd || busy}
            onClick={() => {
              if (page + 1 >= pageCount) rescue.current = "previous";
              onPage(page + 1);
            }}
          >
            <Chevron />
            <span className="sr-only">{t("next")}</span>
          </PageButton>
        </div>
      </div>

      {/* Politely: the operator asked for the page, so they are not surprised
          by it arriving — but a keyboard user who never moved focus needs to
          be told that anything happened at all. */}
      <p aria-live="polite" className="sr-only">
        {t("page-of", { page, pages: pageCount })}
      </p>
    </div>
  );
}

/**
 * The page numbers a pager offers: the first and the last, and the ones either
 * side of this page, with a gap (`null`) for those it leaves out. Seven at most,
 * so the bar keeps its width on any page of any list.
 */
export function pagesAround(page: number, pageCount: number): (number | null)[] {
  if (pageCount <= 1) return [];
  if (pageCount <= 7) return Array.from({ length: pageCount }, (_, index) => index + 1);
  const from = Math.max(2, Math.min(page - 1, pageCount - 4));
  const to = Math.min(pageCount - 1, Math.max(page + 1, 5));
  const middle = Array.from({ length: to - from + 1 }, (_, index) => from + index);
  return [
    1,
    ...(from > 2 ? [null] : []),
    ...middle,
    ...(to < pageCount - 1 ? [null] : []),
    pageCount,
  ];
}

const PageButton = React.forwardRef<HTMLButtonElement, React.ComponentPropsWithoutRef<"button">>(
  function PageButton({ className, ...props }, ref) {
    return (
      <button
        ref={ref}
        type="button"
        {...props}
        className={cn(
          "border-border-strong bg-surface text-foreground-muted hover:text-foreground focus-visible:outline-ring rounded-control flex h-9 w-9 items-center justify-center border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2",
          "disabled:cursor-not-allowed disabled:opacity-40",
          className,
        )}
      />
    );
  },
);

/** Direction-encoding, so it mirrors — `a11y-rtl`'s own example of one that must. */
function Chevron({ back }: { back?: boolean }) {
  return (
    <svg
      className={cn("h-4 w-4 rtl:-scale-x-100", back && "-scale-x-100 rtl:scale-x-100")}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m6 3 5 5-5 5" />
    </svg>
  );
}

/* ---- The row, memoised ---------------------------------------------------
 *
 * `performance-budget` asks for memoised rows with stable props, and is
 * specific that "an inline object or lambda in the parent defeats the memo and
 * is the usual cause of a janky table". So everything this takes is stable:
 * `columns` is a memo, `onToggle` a `useCallback`, `selectLabel` a string, and
 * the rest are primitives. The measurable consequence is that toggling one
 * checkbox in a four-thousand-row table re-renders one row rather than four
 * thousand.
 */
interface DataTableRowProps<T> {
  id: string;
  row: T;
  columns: readonly DataColumn<T>[];
  headerIndex: number;
  showCheckbox: boolean;
  selectable: boolean;
  selected: boolean;
  onToggle: (id: string, checked: boolean) => void;
  selectLabel: string;
  /** 1-based and counting the header, so a screen reader can say where it is. */
  rowIndex?: number;
  showDisclosure: boolean;
  expandable: boolean;
  expanded: boolean;
  onToggleExpanded: (id: string, open: boolean) => void;
  renderExpanded?: (row: T, id: string) => React.ReactNode;
  expandLabel: string;
  collapseLabel: string;
  panelId: string;
  /** How many columns the panel row spans, minus the indent cell it keeps. */
  colCount: number;
  /** Pixels the disclosure control's target reaches past its drawn box. */
  disclosureSlop: number;
  /** Present only while windowing, which is the only time a height matters. */
  observePanel?: (node: HTMLTableRowElement | null) => void | (() => void);
}

function DataTableRowInner<T>({
  id,
  row,
  columns,
  headerIndex,
  showCheckbox,
  selectable,
  selected,
  onToggle,
  selectLabel,
  rowIndex,
  showDisclosure,
  expandable,
  expanded,
  onToggleExpanded,
  renderExpanded,
  expandLabel,
  collapseLabel,
  panelId,
  colCount,
  disclosureSlop,
  observePanel,
}: DataTableRowProps<T>) {
  const open = expanded && expandable;
  return (
    <>
      <TableRow
        // `data-row` is what the height measurement looks for. Measuring beats
        // trusting the constant: one pixel of error per row is four thousand
        // pixels of drift over four thousand rows.
        data-row=""
        aria-rowindex={rowIndex}
        // Not `aria-selected`: that belongs to grids and listboxes, and on a
        // `<tr>` in a plain table it is ignored. The checkbox is the announced
        // state, which is also the thing the operator actually toggles.
        data-selected={selected || undefined}
        className={cn(
          "border-border last:border-0",
          // The panel below carries the row's bottom edge while it is open, so
          // the parent does not draw a second one across the seam.
          open ? "border-b-0" : "border-b",
          selected && "bg-primary-subtle",
        )}
      >
        {showDisclosure && (
          <TableCell className="w-px px-2 py-2.5">
            {expandable ? (
              <DisclosureButton
                expanded={expanded}
                panelId={panelId}
                label={expanded ? collapseLabel : expandLabel}
                slop={disclosureSlop}
                onClick={() => onToggleExpanded(id, !expanded)}
              />
            ) : (
              // Deliberately nothing, not a disabled control. `EmptyState` makes
              // the same argument one level up: an affordance that cannot do
              // anything is worse than the absence it is standing in for. The
              // box stays so the column does not change width row by row.
              <span className="block h-6 w-6" />
            )}
          </TableCell>
        )}
        {showCheckbox && (
          <TableCell className="w-px px-4 py-2.5">
            <Checkbox
              checked={selected}
              disabled={!selectable}
              onCheckedChange={(checked) => onToggle(id, checked === true)}
              aria-label={selectLabel}
            />
          </TableCell>
        )}
        {columns.map((column, index) => {
          const full = column.truncate?.(row);
          const content =
            full === undefined ? (
              column.cell(row)
            ) : (
              // The clipped value keeps its full text in `title` for a pointer
              // and in the cell's own text for a screen reader, which reads
              // content rather than pixels and is unaffected by the ellipsis.
              //
              // The cap is what makes truncation happen at all: a block inside a
              // content-sized `<td>` has no width to overflow, so the cell simply
              // grows and the ellipsis never appears — which is exactly what this
              // column looked like it was doing until the width was measured.
              <span className="block max-w-xs truncate" title={full}>
                {column.cell(row)}
              </span>
            );
          const isRowHeader = index === headerIndex;
          // The identifying cell is the row's heading, so a screen reader names
          // the row by it as it reads across.
          const Cell = isRowHeader ? TableHead : TableCell;
          return (
            <Cell
              key={column.id}
              scope={isRowHeader ? "row" : undefined}
              // Only where a panel exists to be named by it, so a table without
              // expansion gains no ids it has no use for.
              id={isRowHeader && showDisclosure ? `${panelId}-name` : undefined}
              className={cn(
                "text-theme-sm px-4 py-2.5",
                isRowHeader ? "text-foreground font-medium" : "text-foreground-muted",
                alignClass[column.align ?? (column.numeric ? "end" : "start")],
                column.numeric && "tabular-nums",
                column.width === "min" && "whitespace-nowrap",
                // The row's actions stay in reach while the rest scrolls past.
                isPinnedEnd(columns, index) && [
                  "z-raised sticky end-0",
                  selected ? "bg-primary-subtle" : "bg-surface",
                ],
              )}
            >
              {content}
            </Cell>
          );
        })}
      </TableRow>
      {open && (
        /**
         * A second `<tr>` immediately after its parent, which is what puts the
         * children in the reading order a person would expect: this record, then
         * what is under it, then the next record.
         *
         * It keeps the indent cell rather than spanning everything, and that is
         * not decoration. `TableScroll pinFirstColumn` freezes `tr > *:first-child`
         * against the leading edge, so a panel that spanned from column one would
         * be a full-width sticky cell sliding over its own table. The narrow cell
         * takes that treatment harmlessly and lands the panel under the control
         * that opened it.
         */
        <TableRow
          ref={observePanel}
          data-expansion={id}
          /**
           * Its parent's index, not one of its own.
           *
           * `aria-rowcount` on the table counts **records**, and a disclosure is
           * not a record — so a panel that took the next index would push every
           * row below it out of step with the number the table is announcing.
           * The panel belongs to the row above it, and saying so is both true
           * and the only value that leaves the count honest. Absent when the
           * table is not windowing, exactly as the parent row's is.
           */
          aria-rowindex={rowIndex}
          onKeyDown={(event) => {
            /**
             * Escape closes the panel and puts focus back on the control that
             * opened it, which is `a11y-rtl`'s rule for every other layer in
             * this repo applied to one that is not a layer.
             *
             * Guarded on `defaultPrevented` so a menu or a dialog opened
             * *inside* a panel closes itself first rather than taking the whole
             * row down with it — the same "Escape closes the topmost only" the
             * layering scale is built around.
             */
            if (event.key !== "Escape" || event.defaultPrevented) return;
            event.preventDefault();
            onToggleExpanded(id, false);
            const trigger = event.currentTarget.previousElementSibling?.querySelector<HTMLElement>(
              `[aria-controls="${CSS.escape(panelId)}"]`,
            );
            trigger?.focus();
          }}
          className="border-border border-b last:border-0"
        >
          <TableCell className="w-px p-0" />
          <TableCell colSpan={colCount - 1} className="p-0">
            <div
              id={panelId}
              /**
               * A group rather than a region, and named by the record rather
               * than by the control that opened it.
               *
               * `region` is a landmark, and six open rows would put six landmarks
               * in a page's landmark list — a list whose whole value is being
               * short. `group` says the same thing about the content without
               * claiming that. The name points at the row header, so the panel
               * announces itself as *this record's* children rather than
               * repeating the button's label six times.
               */
              role="group"
              aria-labelledby={`${panelId}-name`}
              className="bg-surface-raised border-primary border-s-2 px-4 py-3"
            >
              {renderExpanded?.(row, id)}
            </div>
          </TableCell>
        </TableRow>
      )}
    </>
  );
}

/**
 * The control that opens a row, and the two things it owes a screen reader.
 *
 * `aria-expanded` says which way it will go; `aria-controls` names what it
 * governs, which is what lets a reader jump from the control to the panel
 * rather than hunting for it in the row order. The glyph rotates rather than
 * being swapped, so nothing about the button changes size when it is pressed.
 */
function DisclosureButton({
  expanded,
  panelId,
  label,
  slop,
  onClick,
}: {
  expanded: boolean;
  panelId: string;
  label: string;
  slop: number;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-expanded={expanded}
      aria-controls={panelId}
      data-state={expanded ? "open" : "closed"}
      aria-label={label}
      onClick={onClick}
      className="text-foreground-subtle hover:text-foreground hover:bg-surface-raised focus-visible:outline-ring rounded-item relative flex h-6 w-6 items-center justify-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
    >
      {/* The target a finger needs, reaching past a box drawn for an eye —
          `Checkbox` spends the same arithmetic the same way in this same
          table, and for its reason: a stray tap on a disclosure opens the
          neighbouring row, which costs a glance rather than a value. Nothing
          under a mouse, where two adjacent 44px targets in a dense column
          would overlap. */}
      {slop > 0 && (
        <span
          aria-hidden="true"
          className="absolute"
          style={{ insetInline: -slop, insetBlock: -slop }}
        />
      )}
      {/* Down when shut — there is more below — and up when open. A half
          turn rather than a quarter, deliberately: a quarter turn points the
          glyph sideways, and a sideways chevron is a reading direction, which
          would then have to mirror. Up and down do not. The `data-state` above
          is what the marker reads; `expanded` stays because the panel needs it. */}
      <DisclosureMarker />
    </button>
  );
}

/**
 * `React.memo` loses the generic, so it is restored by assertion.
 *
 * The alternative — dropping the generic and typing rows as `unknown` — would
 * push a cast into every `cell` accessor, which is a worse trade than one cast
 * here.
 */
const DataTableRow = React.memo(DataTableRowInner) as <T>(
  props: DataTableRowProps<T>,
) => React.ReactElement;

/* ---- Resizing ----------------------------------------------------------- */

const MIN_COLUMN_WIDTH = 64;
const MAX_COLUMN_WIDTH = 720;
/** One arrow press. Big enough to be worth pressing, small enough to aim with. */
const RESIZE_STEP = 16;

/**
 * The grip on a column's trailing edge.
 *
 * A `role="separator"` with `aria-valuenow`, so it is a control a screen
 * reader can describe and arrow keys can operate — `a11y-rtl` wants the
 * keyboard path to be the real one rather than an alternative bolted on after
 * the drag works. The pointer delta is negated in a right-to-left document,
 * because dragging *outward* has to widen the column in both directions and
 * `clientX` does not know which way outward is.
 */
function ResizeGrip({
  label,
  width,
  onResize,
}: {
  label: string;
  width?: number;
  onResize: (width: number) => void;
}) {
  const grip = React.useRef<HTMLDivElement>(null);
  // Without this the control reports `aria-valuenow="0"` until somebody drags
  // it, which is a range widget lying about where it is. The rendered width is
  // the answer, and only the DOM knows it.
  const [rendered, setRendered] = React.useState<number>();
  React.useLayoutEffect(() => {
    const cell = grip.current?.closest("th");
    if (cell) setRendered(Math.round(cell.getBoundingClientRect().width));
  }, [width]);

  const clamp = (value: number) =>
    Math.min(MAX_COLUMN_WIDTH, Math.max(MIN_COLUMN_WIDTH, Math.round(value)));

  /** The rendered width when nothing has been set yet, so a drag starts from what is on screen. */
  const currentWidth = () =>
    width ?? grip.current?.closest("th")?.getBoundingClientRect().width ?? MIN_COLUMN_WIDTH;

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    const startX = event.clientX;
    const startWidth = currentWidth();
    const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
    const target = event.currentTarget;
    target.setPointerCapture(event.pointerId);

    const move = (moveEvent: PointerEvent) => {
      const delta = (moveEvent.clientX - startX) * (rtl ? -1 : 1);
      onResize(clamp(startWidth + delta));
    };
    const up = () => {
      target.removeEventListener("pointermove", move);
      target.removeEventListener("pointerup", up);
    };
    target.addEventListener("pointermove", move);
    target.addEventListener("pointerup", up);
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    // Start and End rather than Left and Right: in a right-to-left document
    // the arrow that points at the trailing edge is the other one, and a
    // control that widens on ArrowRight in both directions is wrong in one.
    const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
    const grow = rtl ? "ArrowLeft" : "ArrowRight";
    const shrink = rtl ? "ArrowRight" : "ArrowLeft";
    if (event.key !== grow && event.key !== shrink) return;
    event.preventDefault();
    onResize(clamp(currentWidth() + (event.key === grow ? RESIZE_STEP : -RESIZE_STEP)));
  };

  return (
    <div
      ref={grip}
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      aria-valuenow={Math.round(width ?? rendered ?? MIN_COLUMN_WIDTH)}
      aria-valuemin={MIN_COLUMN_WIDTH}
      aria-valuemax={MAX_COLUMN_WIDTH}
      tabIndex={0}
      onPointerDown={onPointerDown}
      onKeyDown={onKeyDown}
      className="hover:bg-border-strong focus-visible:bg-primary focus-visible:outline-ring inset-block-0 absolute end-0 w-1 cursor-col-resize touch-none focus-visible:outline-2"
    />
  );
}

/* ---- The column panel ---------------------------------------------------
 *
 * Reordering and visibility live in one list rather than in the header, and
 * that is the accessibility decision rather than a layout one. It asks for
 * both drag and keyboard; a header-drag makes the keyboard path an afterthought
 * and brings a right-to-left problem with it, whereas a vertical list is
 * keyboard-native — checkboxes and move buttons — with the drag added on top of
 * something that already worked without it.
 */
function ColumnControls<T>({
  columns,
  preferences,
  onChange,
  lockedId,
}: {
  columns: readonly DataColumn<T>[];
  preferences: ColumnPreferences;
  onChange: (next: ColumnPreferences) => void;
  /** The column that says which row this is. Hiding it leaves a table of anonymous cells. */
  lockedId?: string;
}) {
  const t = useTranslations("tables.data");
  const [dragging, setDragging] = React.useState<string | null>(null);

  // Resolved the same way the table resolves it, and it has to be the same
  // expression rather than a similar one: this list is what the operator sees
  // ticked, and `setHidden` below writes it back complete. Read `?? []` here
  // and a `defaultHidden` column would show as visible in a menu that is
  // describing a table where it is not — and the first unrelated toggle would
  // then store it as shown.
  const hidden = React.useMemo(
    () =>
      new Set(
        preferences.hidden ??
          columns.filter((column) => column.defaultHidden).map((column) => column.id),
      ),
    [columns, preferences.hidden],
  );
  // A stored order is partial by design — it names what was moved. The list
  // shown here has to be complete, so the unnamed columns are appended.
  const order = React.useMemo(() => {
    const declared = columns.map((column) => column.id);
    const stored = (preferences.order ?? []).filter((id) => declared.includes(id));
    return [...stored, ...declared.filter((id) => !stored.includes(id))];
  }, [columns, preferences.order]);

  const byId = new Map(columns.map((column) => [column.id, column]));
  const hiddenCount = columns.filter((column) => hidden.has(column.id)).length;

  const setHidden = (id: string, isHidden: boolean) => {
    const next = new Set(hidden);
    if (isHidden) next.add(id);
    else next.delete(id);
    onChange({ ...preferences, hidden: [...next] });
  };

  const move = (id: string, delta: number) =>
    onChange({ ...preferences, order: moveColumn(order, id, delta) });

  const dropOn = (targetId: string) => {
    if (!dragging || dragging === targetId) return;
    const next = order.filter((id) => id !== dragging);
    next.splice(order.indexOf(targetId), 0, dragging);
    onChange({ ...preferences, order: next });
    setDragging(null);
  };

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button size="sm" variant="outline" className="self-start">
          {t("columns")}
          {hiddenCount > 0 && (
            <span className="text-foreground-subtle tabular-nums">
              {t("columns-hidden", { count: hiddenCount })}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-72 p-2" label={t("columns")}>
        <ul className="flex flex-col">
          {order.map((id, index) => {
            const column = byId.get(id);
            if (!column) return null;
            const locked = id === lockedId;
            return (
              <li
                key={id}
                draggable
                onDragStart={() => setDragging(id)}
                onDragEnd={() => setDragging(null)}
                onDragOver={(event) => event.preventDefault()}
                onDrop={() => dropOn(id)}
                className={cn(
                  "hover:bg-surface-raised rounded-item flex items-center gap-2 px-2 py-1.5",
                  dragging === id && "opacity-50",
                )}
              >
                <Checkbox
                  checked={!hidden.has(id)}
                  disabled={locked}
                  onCheckedChange={(checked) => setHidden(id, checked !== true)}
                  aria-label={column.header}
                />
                <span className="text-theme-sm text-foreground min-w-0 flex-1 truncate">
                  {column.header}
                </span>
                <MoveButton
                  disabled={index === 0}
                  onClick={() => move(id, -1)}
                  label={t("move-up", { column: column.header })}
                  up
                />
                <MoveButton
                  disabled={index === order.length - 1}
                  onClick={() => move(id, 1)}
                  label={t("move-down", { column: column.header })}
                />
              </li>
            );
          })}
        </ul>
        <Button size="sm" variant="ghost" className="mt-1 w-full" onClick={() => onChange({})}>
          {t("columns-reset")}
        </Button>
      </PopoverContent>
    </Popover>
  );
}

function MoveButton({
  disabled,
  onClick,
  label,
  up,
}: {
  disabled: boolean;
  onClick: () => void;
  label: string;
  up?: boolean;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-label={label}
      className="text-foreground-subtle hover:text-foreground focus-visible:outline-ring rounded-item flex h-6 w-6 items-center justify-center transition-colors focus-visible:outline-2 disabled:opacity-30"
    >
      {/* Up and down are not reading directions, so this does not mirror. */}
      <svg
        className={cn("h-3.5 w-3.5", !up && "rotate-180")}
        viewBox="0 0 12 12"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M6 9.5v-7M3 5.5 6 2.5l3 3" />
      </svg>
    </button>
  );
}

export type { DataTableCard };
