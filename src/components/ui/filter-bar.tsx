"use client";

import { Check, SlidersHorizontal } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Combobox } from "@/components/ui/combobox";
import { DatePicker, type DateRangeValue } from "@/components/ui/date-picker";
import { NativeSelect } from "@/components/ui/native-select";
import { SearchInput } from "@/components/ui/search-input";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetFooter,
  SheetSummary,
  SheetTrigger,
  type SheetSummaryItem,
} from "@/components/ui/sheet";
import {
  clearedQuery,
  isFiltered,
  withFilter,
  withRange,
  withSearch,
  type ListEndpoint,
  type ListQuery,
} from "@/lib/api/list-query";
import { cn } from "@/lib/cn";
import { formatDay, formatNumber } from "@/lib/format";

export interface FilterOption {
  value: string;
  /** Already translated, or server text. The base names no option. */
  label: string;
  /**
   * How many records this option would leave — a facet count.
   *
   * Optional and rendered only when given. Neither backend has an **admin**
   * facet endpoint (the one `/catalog/facets` is a storefront's product
   * catalogue), so counts are an enrichment a caller may have, never something
   * this component assumes and then shows a blank for.
   */
  count?: number;
}

/**
 * `toggle` is a filter with one way to be on — "only the reported ones", "the
 * switched-off ones too" — drawn as a button that shows it is pressed and sends
 * its one option's value, or nothing. A select of one option offers the same
 * words twice and never says whether it is on.
 */
export type FilterKind = "select" | "multiselect" | "date-range" | "boolean" | "toggle";

/**
 * Where the controls live.
 *
 * `auto` reads the viewport and is what every screen wants: a bar on a desktop,
 * a sheet on a phone.
 *
 * `sheet` is for the surface the viewport cannot describe. A bar inside a
 * floating window or an `xl` metadata column is 320px wide at 1440px, and the
 * media query says *wide* — so it draws six controls over five rows above the
 * list, which is the exact shape the sheet exists to prevent. `responsive` is
 * explicit that reshaping is decided per surface; this is the surface saying
 * so. There is deliberately no `bar` counterpart: a narrow surface forcing the
 * inline row is the defect, not a use.
 */
export type FilterBarLayout = "auto" | "sheet";

export interface FilterDefinition {
  /** The `ListQuery.filters` key, and what the adapter sends. */
  key: string;
  kind: FilterKind;
  /** Already translated. */
  label: string;
  options?: FilterOption[];
}

export interface FilterBarProps extends Omit<React.ComponentPropsWithoutRef<"div">, "onChange"> {
  filters: readonly FilterDefinition[];
  /**
   * Decides whether a search box is drawn at all.
   *
   * Only 44 of Quarkino's 131 paged lists take `q`, so this is read rather than assumed — the same rule `sortable`
   * follows, and the same reason: a control that cannot work is not offered.
   */
  endpoint: ListEndpoint;
  query: ListQuery;
  onQueryChange: (query: ListQuery) => void;
  /** Announced when it changes, which is the only feedback a filter gives. */
  resultCount?: number;
  searchPlaceholder?: string;
  /**
   * The list's request is in flight. The search box's glyph turns to a spinner
   * after the 200ms threshold, which is the one place an operator who just
   * typed is looking.
   */
  searching?: boolean;
  /** How long typing settles. Short, because `q` is documented as as-you-type. */
  debounceMs?: number;
  /** Where the controls live. See `FilterBarLayout` — `auto` reads the viewport. */
  layout?: FilterBarLayout;
  /**
   * What closes the row at its inline end: the list's order, its columns. The
   * caller decides where each shows; a phone usually draws its own.
   */
  end?: React.ReactNode;
}

const DEFAULT_DEBOUNCE_MS = 300;

/**
 * The controls that turn a list of everything into somebody's queue.
 *
 * Renders from a declaration, edits a `ListQuery`, and owns neither the data
 * nor the URL. That is the same split `DataTable` takes and for the same
 * reason: this has to work inside a catalogue cell where there is no route to
 * write to, and inside a sheet on a phone. `useListQueryUrl` is the one line
 * that puts the query in the address bar.
 *
 * **Debounced against the query, never against the keystroke.** The input
 * updates immediately — a search box that lags behind typing feels broken —
 * and only the request waits.
 *
 * **The sheet carries its own readout**. On a phone the panel covers
 * the list, the result count and the chips row together, so an operator
 * changing six filters learned nothing about any of them until they dismissed
 * it — and the desktop bar, which needs it least, had the number on screen the
 * whole time. The footer answers with what is applied, what it leaves, and the
 * way out of all of it; see `summary` below for why it is not an `Apply`.
 */
export function FilterBar({
  filters,
  endpoint,
  query,
  onQueryChange,
  resultCount,
  searchPlaceholder,
  searching = false,
  debounceMs = DEFAULT_DEBOUNCE_MS,
  layout = "auto",
  end,
  className,
  ...props
}: FilterBarProps) {
  const t = useTranslations("filters");
  const locale = useLocale();

  /**
   * What is in the box, which is not what has been asked for yet.
   *
   * Two values on purpose: the input follows the keystroke and the query
   * follows the debounce. Reset when the query's search changes from outside —
   * a saved view or a Back navigation — so the box does not keep showing a
   * word nobody is searching for any more.
   */
  /** A filter or a search narrows what is listed. */
  const narrowed = isFiltered(query);
  const [typed, setTyped] = React.useState(query.search ?? "");
  const committed = React.useRef(query.search ?? "");
  React.useEffect(() => {
    if ((query.search ?? "") !== committed.current) {
      committed.current = query.search ?? "";
      setTyped(query.search ?? "");
    }
  }, [query.search]);

  const latest = React.useRef({ query, onQueryChange });
  React.useEffect(() => {
    latest.current = { query, onQueryChange };
  });

  React.useEffect(() => {
    if (typed === committed.current) return;
    const timer = setTimeout(() => {
      // Enter may have asked for this one already; asking twice would send
      // the same query twice and reset the page a second time.
      if (typed === committed.current) return;
      committed.current = typed;
      latest.current.onQueryChange(withSearch(latest.current.query, typed));
    }, debounceMs);
    return () => clearTimeout(timer);
  }, [typed, debounceMs]);

  /** Enter, or clearing the box: the operator has finished, so the timer need not finish too. */
  const searchNow = (value: string) => {
    if (value === committed.current) return;
    committed.current = value;
    onQueryChange(withSearch(query, value));
  };

  /**
   * Controlled, for one reason: while the sheet is open there must be exactly
   * one live region, and only this component knows which.
   *
   * Measured at 375px rather than assumed. A modal Radix dialog leaves the
   * application root **in** the accessibility tree in this version — it locks
   * `body` scroll and hides nothing — so the bar's readout is still live
   * behind the scrim, and a second copy in the sheet would announce the same
   * number twice. The one below the trigger takes over for exactly as long as
   * the sheet is up.
   */
  const [sheetOpen, setSheetOpen] = React.useState(false);

  const chips = activeChips(filters, query, t, locale);
  /** Beside a search box the button is a glyph and a count; alone it says its name. */
  const iconOnly = layout === "auto" && endpoint.searchable;
  const controls = (
    <>
      {filters.map((filter) => (
        <FilterControl
          key={filter.key}
          filter={filter}
          query={query}
          onQueryChange={onQueryChange}
        />
      ))}
    </>
  );

  /**
   * What the sheet covers up, put back where the operator can read it.
   *
   * The panel hides the list, the count and the chips row all at once, so
   * somebody changing six filters on a phone learns nothing until they dismiss
   * it. **Not an `Apply` button**, which is what the source block this came
   * from puts here: every control writes the query directly, and adding a
   * commit step would make the panel modal in a way it is not.
   *
   * Two rows, and the second is optional rather than nought. `resultCount` is
   * an enrichment a caller may have — neither backend has an admin facet
   * endpoint — so a sheet whose caller passes none shows what is applied and
   * says nothing about what it left. **Empty is not zero**: an absent count
   * draws no row, and a count of nought draws `0`.
   */
  const summary: SheetSummaryItem[] = [
    {
      label: t("filters"),
      // "None" rather than a nought, because "no filter is applied" and "this
      // query matches nothing" are different facts about different numbers and
      // a reader meeting `0` twice cannot tell which is which.
      value: chips.length === 0 ? t("none-applied") : formatNumber(chips.length, { locale }),
    },
  ];
  if (resultCount !== undefined) {
    summary.push({
      label: t("results"),
      value: formatNumber(resultCount, { locale }),
      // The figure the whole panel is about — the one an operator is watching
      // while they narrow.
      emphasis: true,
    });
  }

  return (
    <div {...props} className={cn("flex flex-col gap-3", className)}>
      <div className="flex flex-wrap items-center gap-2">
        {endpoint.searchable && (
          <SearchInput
            value={typed}
            onValueChange={setTyped}
            onSearch={searchNow}
            loading={searching}
            placeholder={searchPlaceholder ?? t("search")}
            aria-label={searchPlaceholder ?? t("search")}
            className="h-10 placeholder:text-ellipsis max-md:h-11 max-md:min-w-0 max-md:flex-1 md:w-80"
          />
        )}

        {/* Below `md` the controls move into a sheet rather than wrapping into
            six rows above the table. `responsive`: reshape, never shrink. */}
        {layout === "auto" && (
          <div className="hidden flex-wrap items-center gap-2 md:flex">{controls}</div>
        )}
        <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
          <SheetTrigger asChild>
            <Button
              size="sm"
              variant="outline"
              className={cn(
                layout === "auto" && "md:hidden",
                iconOnly && "relative size-11 shrink-0 px-0",
              )}
            >
              <SlidersHorizontal aria-hidden="true" className="size-4.5 shrink-0" />
              <span className={cn(iconOnly && "sr-only")}>{t("filters")}</span>
              {chips.length > 0 && (
                <span
                  className={cn(
                    "tabular-nums",
                    iconOnly &&
                      "bg-primary text-on-primary rounded-chip absolute -end-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center px-1 text-xs",
                  )}
                >
                  {formatNumber(chips.length, { locale })}
                </span>
              )}
            </Button>
          </SheetTrigger>
          <SheetContent side="bottom" title={t("filters")} closeLabel={t("close")}>
            {/* `SheetBody scroll`, and it is a fix rather than a tidy-up. This
                was `className="flex flex-col gap-3 p-4"` on the panel itself
                with nothing scrollable anywhere in it — so a filter set taller
                than 90dvh was drawn straight past the edge the sheet slid in
                from, off screen and reachable by nothing. Measured at 740x360
                with a realistic filter count: a 306px panel holding 690px of
                controls. How many filters a fork declares is not this file's to
                know, which is exactly why the scrolling belongs to the sheet. */}
            <SheetBody scroll className="flex flex-col gap-3">
              {controls}
            </SheetBody>
            {(resultCount !== undefined || chips.length > 0) && (
              <SheetFooter
                summary={
                  // The live region for as long as the sheet is up. It is not
                  // announced on arrival — a region inserted with its content
                  // already in it is not a change — so opening the panel is
                  // quiet and changing a filter is not.
                  <SheetSummary aria-live="polite" items={summary} />
                }
              >
                {/* The chips row is behind the scrim too, and it is where
                    `clear-all` lives. Without this the only way out of six
                    filters from inside the panel is six controls, one at a
                    time. It does not close the sheet: watching the count fall
                    to the whole list is the point of the row above it. */}
                {chips.length > 0 && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => onQueryChange(clearedQuery(query))}
                  >
                    {t("clear-all")}
                  </Button>
                )}
              </SheetFooter>
            )}
          </SheetContent>
        </Sheet>

        {resultCount !== undefined && (
          // The only feedback a filter gives. Politely: the operator caused
          // this and is not waiting to be interrupted by it.
          //
          // Silent while the sheet is open, because the sheet's own summary is
          // then the region that speaks. Two polite regions carrying the same
          // number announce it twice, and this one is behind a scrim that does
          // not hide it from a screen reader.
          <p
            aria-live={sheetOpen ? "off" : "polite"}
            className={cn(
              "text-theme-xs text-foreground-subtle tabular-nums max-md:basis-full md:ms-auto",
              // Said, and not drawn, until a filter narrows the list: the
              // whole count is the "All" tab's and the pager's to show, as the
              // board draws it, and this stays the region a filter speaks in.
              !narrowed && "sr-only",
            )}
          >
            {t("result-count", { count: resultCount })}
          </p>
        )}
        {end && (
          <div
            className={cn(
              "flex items-center gap-2",
              (resultCount === undefined || !narrowed) && "ms-auto",
            )}
          >
            {end}
          </div>
        )}
      </div>

      {chips.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {/* State is never hidden: everything narrowing the list is on screen
              and removable one at a time. A filter an operator cannot see is a
              filter they will blame the data for. */}
          {chips.map((chip) => (
            <button
              key={chip.id}
              type="button"
              onClick={() => onQueryChange(chip.remove(query))}
              className="border-border-strong bg-surface-raised text-theme-xs text-foreground-muted hover:text-foreground focus-visible:outline-ring rounded-chip inline-flex items-center gap-1.5 border px-2.5 py-1 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              <span className="text-foreground-subtle">{chip.label}</span>
              {chip.value}
              <span aria-hidden="true">×</span>
              <span className="sr-only">{t("remove-filter", { filter: chip.label })}</span>
            </button>
          ))}
          <Button size="sm" variant="ghost" onClick={() => onQueryChange(clearedQuery(query))}>
            {t("clear-all")}
          </Button>
        </div>
      )}
    </div>
  );
}

function FilterControl({
  filter,
  query,
  onQueryChange,
}: {
  filter: FilterDefinition;
  query: ListQuery;
  onQueryChange: (query: ListQuery) => void;
}) {
  const t = useTranslations("filters");
  const locale = useLocale();
  const value = query.filters?.[filter.key];
  const options = filter.options ?? [];
  // The count in the reader's digits: an `<option>` is plain text, so this
  // is the one place it can be written.
  const label = (option: FilterOption) =>
    option.count === undefined
      ? option.label
      : `${option.label} (${formatNumber(option.count, { locale })})`;

  if (filter.kind === "date-range") {
    return (
      <DatePicker
        mode="range"
        // A placeholder is not an accessible name: it is the text shown while
        // the control is empty, and it disappears exactly when someone might
        // want to know what they are looking at. The two select branches below
        // always knew this; these two did not.
        aria-label={filter.label}
        value={{ from: query.range?.from ?? null, to: query.range?.to ?? null }}
        onValueChange={(next: DateRangeValue) =>
          onQueryChange(
            withRange(query, { from: next.from ?? undefined, to: next.to ?? undefined }),
          )
        }
        placeholder={filter.label}
        className="w-auto"
      />
    );
  }

  if (filter.kind === "multiselect") {
    return (
      <Combobox
        multiple
        aria-label={filter.label}
        options={options.map((option) => ({ value: option.value, label: label(option) }))}
        value={Array.isArray(value) ? (value as string[]) : []}
        placeholder={filter.label}
        onValueChange={(next) => onQueryChange(withFilter(query, filter.key, next))}
        className="w-52"
      />
    );
  }

  if (filter.kind === "toggle") {
    const on = options[0]?.value ?? "true";
    const pressed = value !== undefined && value !== null && String(value) === on;
    return (
      <Button
        type="button"
        size="sm"
        variant="outline"
        aria-pressed={pressed}
        onClick={() => onQueryChange(withFilter(query, filter.key, pressed ? undefined : on))}
        className={cn("h-10", pressed && "border-primary bg-primary-subtle text-primary")}
      >
        {pressed && <Check aria-hidden="true" className="size-4" />}
        {options[0] ? label(options[0]) : filter.label}
      </Button>
    );
  }

  if (filter.kind === "boolean") {
    return (
      <NativeSelect
        aria-label={filter.label}
        value={value === undefined ? "" : String(value)}
        onChange={(event) =>
          onQueryChange(
            withFilter(
              query,
              filter.key,
              event.target.value === "" ? undefined : event.target.value,
            ),
          )
        }
        className="h-10 w-auto ps-3 pe-9 text-sm"
      >
        {/* Three states, not two. A checkbox makes "unchecked" mean both
            "show me the false ones" and "I do not care", which are different
            questions and would send different requests. */}
        <option value="">{filter.label}</option>
        <option value="true">{t("yes")}</option>
        <option value="false">{t("no")}</option>
      </NativeSelect>
    );
  }

  return (
    <NativeSelect
      aria-label={filter.label}
      value={typeof value === "string" ? value : ""}
      onChange={(event) => onQueryChange(withFilter(query, filter.key, event.target.value))}
      className="h-10 w-auto ps-3 pe-9 text-sm"
    >
      <option value="">{filter.label}</option>
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {label(option)}
        </option>
      ))}
    </NativeSelect>
  );
}

interface Chip {
  id: string;
  label: string;
  value: string;
  remove: (query: ListQuery) => ListQuery;
}

/** Everything currently narrowing the list, in the order it was declared. */
function activeChips(
  filters: readonly FilterDefinition[],
  query: ListQuery,
  t: (key: string, values?: Record<string, string | number>) => string,
  locale: string,
): Chip[] {
  const chips: Chip[] = [];

  if (query.search?.trim()) {
    chips.push({
      id: "search",
      label: t("search"),
      value: query.search,
      remove: (current) => withSearch(current, ""),
    });
  }

  for (const filter of filters) {
    if (filter.kind === "date-range") {
      const { from, to } = query.range ?? {};
      if (!from && !to) continue;
      const shown = [from, to]
        .filter(Boolean)
        .map((day) => formatDay(day!, { locale }))
        .join(" – ");
      chips.push({
        id: filter.key,
        label: filter.label,
        value: shown,
        remove: (current) => withRange(current, {}),
      });
      continue;
    }

    const value = query.filters?.[filter.key];
    if (value === undefined || value === null || value === "") continue;
    const values = Array.isArray(value) ? value : [value];
    if (!values.length) continue;

    const shown = values
      .map((entry) => {
        const option = filter.options?.find((candidate) => candidate.value === String(entry));
        if (option) return option.label;
        if (filter.kind === "boolean") return String(entry) === "true" ? t("yes") : t("no");
        return String(entry);
      })
      .join(", ");

    chips.push({
      id: filter.key,
      label: filter.label,
      value: shown,
      remove: (current) => withFilter(current, filter.key, undefined),
    });
  }

  // `isFiltered` is the same question one level up; if it disagrees with this,
  // the empty state and the chips are telling the operator different things.
  if (chips.length === 0 && isFiltered(query)) {
    chips.push({
      id: "other",
      label: t("filters"),
      value: t("active"),
      remove: clearedQuery,
    });
  }

  return chips;
}
