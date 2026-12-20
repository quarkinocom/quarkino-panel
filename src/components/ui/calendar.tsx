"use client";

import { useLocale, useTranslations } from "next-intl";
import * as React from "react";

import { useNow } from "@/hooks/useNow";
import {
  addCalendarDays,
  addCalendarMonths,
  daysInCalendarMonth,
  fromCalendarDate,
  fromIsoDay,
  isDayAllowed,
  monthGrid,
  seekAllowedDay,
  toCalendarDate,
  toIsoDay,
  weekInfo,
  weekdayOrder,
  type CalendarDate,
  type DayBounds,
} from "@/lib/calendar";
import {
  calendarFor,
  formatDay,
  formatNumber,
  isoDayIn,
  monthName,
  weekdayName,
} from "@/lib/format";
import { cn } from "@/lib/cn";

/** ISO `YYYY-MM-DD`, or null. The wire format never changes with the calendar. */
export type DateValue = string | null;
export type DateRangeValue = { from: DateValue; to: DateValue };

/**
 * A mark inside a day's cell — a count, a price, an availability dot, a
 * closure. Return `null` for a day that carries nothing.
 *
 * **It is handed the ISO day, never a `Date`.** That is the same string the
 * value uses, and the reason is the round-trip rule this whole component is
 * built on: the calendar is a presentation, and a caller given a `Date` ends
 * up doing Gregorian arithmetic on a day a Persian operator picked.
 *
 * **Both halves come back together**, and that is the point of the shape.
 * `node` is what is drawn and is `aria-hidden`; `label` is appended to the
 * day's accessible name, which is already the whole date. A mark that changes
 * which day somebody picks has to be announced, and one supplied without the
 * other is the defect measured on `FormField` — a control whose name has
 * quietly swallowed something, or lost it.
 */
export type DayMark = (isoDay: string) => { node: React.ReactNode; label: string } | null;

export interface CalendarOptions extends DayBounds {
  dayMark?: DayMark;
  /**
   * Mark the locale's weekend, **as the locale defines it** — Friday under
   * `fa`, Saturday and Sunday under `en`. Asked of `Intl`, never tabulated
   * (`weekInfo` in `src/lib/calendar.ts`). Holidays are not weekends and are
   * not here: they are announced each year, so they are the caller's data, and
   * reach the grid through `isDisabled` or `dayMark`.
   */
  weekend?: boolean;
}

interface CalendarBase extends CalendarOptions {
  /**
   * The month shown first when there is no value, as an ISO day in it.
   *
   * Without either, the calendar opens on today — which is a clock reading,
   * so on the server and on the first client render there is no month to show
   * yet and the frame is drawn empty. A page that renders a calendar inline
   * and wants it in the first HTML passes this.
   */
  defaultMonth?: string;
  /** *Today* and *Clear* under the grid. The picker's, and optional inline. */
  footer?: boolean;
  /**
   * Called once a pick is finished: one day in single mode, the second end
   * of a range, or *Clear*. `DatePicker` closes its popover on it.
   */
  onDone?: () => void;
  /**
   * How many months are drawn side by side. Two is what a range asks
   * for: most ranges an operator picks cross a month boundary. The days either
   * side of a month are left out when there are two, because the same day
   * drawn twice is two buttons claiming one tab stop.
   */
  months?: 1 | 2;
  /** The group's name. Defaults to the word for a calendar. */
  "aria-label"?: string;
  className?: string;
}

export type CalendarProps = CalendarBase &
  (
    | { mode?: "single"; value: DateValue; onValueChange: (value: DateValue) => void }
    | { mode: "range"; value: DateRangeValue; onValueChange: (value: DateRangeValue) => void }
  );

/** Subscribing to something that never changes is subscribing to nothing. */
const noSubscription = () => () => {};
const noWeekend = () => null;

/**
 * A month grid in whatever calendar the locale implies.
 *
 * It was `DatePicker`'s private `MonthView` until a page needed one without a
 * trigger, and it is still exactly what the picker draws — the picker renders
 * this. Two things came with the extraction, because an inline grid is one a
 * keyboard lands on directly.
 *
 * **One tab stop and the arrow keys**, which is the grid model every date
 * picker in the platform's own widgets uses: the arrows move a day or a week,
 * *Page Up* and *Page Down* a month (with Shift, a year), *Home* and *End* the
 * ends of the week. The arrows follow the reading direction, which is read off
 * the element at the moment of the key press rather than from a provider, so
 * the catalogue's direction switch and the application agree.
 *
 * **A day can be refused**: `min`, `max` and `isDisabled`. A refused day stays
 * in the grid, because a hole in a calendar is a different claim from a day
 * that exists and cannot be had. It is `aria-disabled`, it is struck through
 * rather than only faded, and the arrow keys step over it.
 *
 * **A range is a band, and the band is said as well as drawn**. While
 * the second end is being chosen, the band follows the pointer *and* the
 * focus, so a keyboard sees what a mouse sees. A day inside a chosen range
 * carries it in its name, and a polite status line under the grid says what
 * to do next and how many days the band holds.
 */
export function Calendar(props: CalendarProps) {
  const {
    min,
    max,
    isDisabled,
    dayMark,
    weekend,
    defaultMonth,
    footer,
    onDone,
    months = 1,
    className,
  } = props;
  const range = props.mode === "range";
  const locale = useLocale();
  const t = useTranslations("calendar-grid");
  const calendar = calendarFor(locale);
  const bounds: DayBounds = { min, max, isDisabled };
  const allowed = (day: string) => isDayAllowed(day, bounds);

  const selected = range ? props.value.from : props.value;
  const to = range ? props.value.to : null;

  // Today *in the configured zone*, and only once there is a clock:
  // `null` on the server, so an inline calendar hydrates without disagreeing
  // with the HTML about what day it is.
  const now = useNow();
  const today = now === null ? null : isoDayIn(now);

  const seed = selected ?? defaultMonth ?? null;
  const [cursor, setCursor] = React.useState<CalendarDate | null>(() =>
    seed ? toCalendarDate(fromIsoDay(seed), calendar) : null,
  );
  const shown = cursor ?? (today ? toCalendarDate(fromIsoDay(today), calendar) : null);

  // Which end of the range the next click sets. Fresh on every mount, so a
  // half-finished range never carries over to the picker's next visit.
  const [pickingEnd, setPickingEnd] = React.useState(false);
  // Where the band would end if the next click landed here: the day under
  // the pointer, or the day with focus.
  const [preview, setPreview] = React.useState<string | null>(null);
  // The day that holds the grid's one tab stop, once somebody has moved it.
  const [active, setActive] = React.useState<string | null>(null);
  const focusAfterRender = React.useRef(false);
  const root = React.useRef<HTMLDivElement>(null);

  // The weekend is asked of `Intl`, and not every engine answers, so it is a
  // client value: none on the server, the locale's on the client. Otherwise
  // an engine without `getWeekInfo` hydrates a grid the server marked.
  const weekendDays = React.useSyncExternalStore(
    noSubscription,
    () => (weekend ? (weekInfo(locale)?.weekend ?? null) : null),
    noWeekend,
  );

  React.useEffect(() => {
    if (!focusAfterRender.current) return;
    focusAfterRender.current = false;
    root.current?.querySelector<HTMLButtonElement>('[data-day][tabindex="0"]')?.focus();
  });

  const id = React.useId();

  if (!shown) {
    return <div aria-busy="true" className={cn("min-h-72", className)} />;
  }

  const pages = Array.from({ length: months }, (_, index) =>
    addCalendarMonths({ ...shown, day: 1 }, index, calendar),
  );
  const edge = (page: CalendarDate, which: "first" | "last") =>
    toIsoDay(
      fromCalendarDate(
        {
          ...page,
          day: which === "first" ? 1 : daysInCalendarMonth(page.year, page.month, calendar),
        },
        calendar,
      ),
    );
  const first = edge(pages[0]!, "first");
  const last = edge(pages[pages.length - 1]!, "last");
  const order = weekdayOrder(calendar);
  const columnOf = (day: string) => order.indexOf(fromIsoDay(day).getUTCDay());
  // Whether *any* shown day carries a mark. The cell size is a property of
  // the grid rather than of a cell — sizing each button by its own mark would
  // give a month with three marked days three sizes of row.
  const marked =
    Boolean(dayMark) &&
    pages.some((page) =>
      monthGrid(page.year, page.month, calendar).some((date) => dayMark?.(toIsoDay(date))),
    );

  const shownDay = (day: string) => day >= first && day <= last;
  const visible = (day: string | null): day is string =>
    Boolean(day && shownDay(day) && allowed(day));
  const stop =
    [active, selected, to, today].find(visible) ??
    seekAllowedDay(toIsoDay(addCalendarDays(fromIsoDay(first), -1)), 1, {
      ...bounds,
      max: max && max < last ? max : last,
    });

  // The band: the chosen range, or the one the next click would make.
  const end = range ? (to ?? (pickingEnd && selected ? preview : null)) : null;
  const [low, high] =
    selected && end ? (end < selected ? [end, selected] : [selected, end]) : [null, null];
  const inBand = (day: string) => Boolean(low && high && low !== high && day >= low && day <= high);
  const length =
    low && high
      ? Math.round((fromIsoDay(high).getTime() - fromIsoDay(low).getTime()) / 86_400_000) + 1
      : 0;

  const show = (day: string) => setCursor(toCalendarDate(fromIsoDay(day), calendar));

  const choose = (day: string) => {
    if (!allowed(day)) return;
    setActive(day);
    if (!range) {
      props.onValueChange(day);
      onDone?.();
      return;
    }
    if (!pickingEnd || !selected) {
      // First click starts a new range. Clearing `to` matters: leaving the old
      // end in place shows a span the operator did not ask for.
      props.onValueChange({ from: day, to: null });
      setPickingEnd(true);
      setPreview(null);
      return;
    }
    // Clicking before the start means they meant that as the start.
    props.onValueChange(day < selected ? { from: day, to: selected } : { from: selected, to: day });
    setPickingEnd(false);
    setPreview(null);
    onDone?.();
  };

  const moveTo = (day: string | null) => {
    if (!day) return;
    setActive(day);
    if (!shownDay(day)) show(day);
    focusAfterRender.current = true;
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLTableElement>) => {
    const from = (event.target as HTMLElement).closest<HTMLElement>("[data-day]")?.dataset.day;
    if (!from) return;
    // `:dir()` rather than the computed `direction`: the same answer in a
    // browser, and the one jsdom can also give, so a test can hold it.
    const rtl = event.currentTarget.matches(":dir(rtl)");
    const forward = rtl ? "ArrowLeft" : "ArrowRight";
    const back = rtl ? "ArrowRight" : "ArrowLeft";
    const column = columnOf(from);
    const month = (delta: number) => {
      const here = toCalendarDate(fromIsoDay(from), calendar);
      const there = toIsoDay(fromCalendarDate(addCalendarMonths(here, delta, calendar), calendar));
      return allowed(there) ? there : seekAllowedDay(there, delta > 0 ? 1 : -1, bounds);
    };
    const moves: Record<string, () => string | null> = {
      [forward]: () => seekAllowedDay(from, 1, bounds),
      [back]: () => seekAllowedDay(from, -1, bounds),
      ArrowDown: () => seekAllowedDay(from, 7, bounds),
      ArrowUp: () => seekAllowedDay(from, -7, bounds),
      PageDown: () => month(event.shiftKey ? 12 : 1),
      PageUp: () => month(event.shiftKey ? -12 : -1),
      Home: () =>
        seekAllowedDay(toIsoDay(addCalendarDays(fromIsoDay(from), -column - 1)), 1, bounds),
      End: () =>
        seekAllowedDay(toIsoDay(addCalendarDays(fromIsoDay(from), 7 - column)), -1, bounds),
    };
    const move = moves[event.key];
    if (!move) return;
    event.preventDefault();
    const next = move();
    // Home and End stay inside the week they were pressed in.
    if (next && (event.key === "Home" || event.key === "End")) {
      const offset = Math.round(
        (fromIsoDay(next).getTime() - fromIsoDay(from).getTime()) / 86_400_000,
      );
      if (column + offset < 0 || column + offset > 6) return;
    }
    moveTo(next);
  };

  const step = (delta: number) => setCursor(addCalendarMonths(shown, delta, calendar));
  const earlierClosed = Boolean(min && first <= min);
  const laterClosed = Boolean(max && last >= max);

  /** What the status line says, in range mode: the next step, and the length. */
  const status = !range
    ? null
    : pickingEnd && selected
      ? length > 1
        ? t("range-end-length", { count: length })
        : t("range-end")
      : low && high
        ? t("range-length", { count: length })
        : t("range-start");

  const month = (page: CalendarDate, index: number) => {
    const headingId = `${id}-${index}`;
    const grid = monthGrid(page.year, page.month, calendar);
    const pageFirst = edge(page, "first");
    const pageLast = edge(page, "last");
    const inPage = (day: string) => day >= pageFirst && day <= pageLast;
    // Keyed by position, never by month: a key that changes on every page
    // turn remounts the month, and the Next button a keyboard just pressed
    // goes with it.
    return (
      <div key={index} className="min-w-0">
        <div className="mb-2 flex items-center justify-between gap-2">
          {/* Previous is the *earlier* month, so it sits on the leading edge in
              both directions — the chevron mirrors, the meaning does not. With
              two months, each button sits beside the month it moves away from. */}
          {index === 0 ? (
            <button
              type="button"
              aria-label={t("previous-month")}
              disabled={earlierClosed}
              onClick={() => step(-1)}
              className={NAV}
            >
              <svg
                aria-hidden="true"
                className="h-4 w-4 rtl:-scale-x-100"
                viewBox="0 0 16 16"
                fill="none"
              >
                <path
                  d="M10 3.5L5.5 8l4.5 4.5"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
          ) : (
            <span aria-hidden="true" className="h-8 w-8" />
          )}

          <p
            id={headingId}
            aria-live="polite"
            className="text-theme-sm text-foreground font-medium"
          >
            {monthName(page.year, page.month, { locale })}{" "}
            {/* Through the formatter like everything else: 1405 in Persian
                digits, 2026 in Latin ones, and no grouping separator — a year
                is not a quantity to be read in thousands. */}
            {formatNumber(page.year, { locale, useGrouping: false })}
          </p>

          {index === pages.length - 1 ? (
            <button
              type="button"
              aria-label={t("next-month")}
              disabled={laterClosed}
              onClick={() => step(1)}
              className={NAV}
            >
              <svg
                aria-hidden="true"
                className="h-4 w-4 rtl:-scale-x-100"
                viewBox="0 0 16 16"
                fill="none"
              >
                <path
                  d="M6 3.5L10.5 8 6 12.5"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
          ) : (
            <span aria-hidden="true" className="h-8 w-8" />
          )}
        </div>

        <table
          aria-labelledby={headingId}
          onKeyDown={onKeyDown}
          onPointerLeave={() => setPreview(null)}
          className="w-full border-collapse"
        >
          <thead>
            <tr>
              {order.map((weekday) => (
                <th
                  key={weekday}
                  scope="col"
                  // The full name is what a screen reader reads; the narrow
                  // one is what fits in a 36px column.
                  abbr={weekdayName(weekday, { locale })}
                  className={cn(
                    "text-theme-xs pb-1 text-center font-medium",
                    weekendDays?.includes(weekday)
                      ? "text-danger-strong"
                      : "text-foreground-subtle",
                  )}
                >
                  {weekdayName(weekday, { locale }, "narrow")}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: grid.length / 7 }, (_, week) => (
              <tr key={week}>
                {grid.slice(week * 7, week * 7 + 7).map((date, column) => {
                  const day = toIsoDay(date);
                  const outside = !inPage(day);
                  // With two months the neighbours' days are the other
                  // month's own, so drawing them here would draw them twice.
                  if (outside && pages.length > 1) return <td key={day} className="p-0.5" />;
                  const parts = toCalendarDate(date, calendar);
                  const refused = !allowed(day);
                  const isSelected = range ? day === selected || day === to : day === selected;
                  const banded = inBand(day);
                  // Inside a range the operator chose, and said so: the band
                  // is not colour alone. A preview is not a choice, so it is
                  // drawn and counted in the status line, not named.
                  const within = Boolean(to && banded && !isSelected);
                  const isToday = day === today;
                  const isWeekend = !outside && Boolean(weekendDays?.includes(date.getUTCDay()));
                  const mark = dayMark?.(day) ?? null;
                  const name = [
                    formatDay(date, { locale, style: "long" }),
                    within && t("in-range"),
                    mark?.label,
                  ]
                    .filter(Boolean)
                    .join(" — ");
                  return (
                    <td
                      key={day}
                      className={cn(
                        "p-0.5",
                        // The band is painted on the cell, not the button, so
                        // it runs through the gaps between days. Its ends are
                        // rounded on logical sides, and so is every row and
                        // month edge it is cut by.
                        banded && "bg-primary-subtle",
                        banded &&
                          (day === low || column === 0 || day === pageFirst) &&
                          "rounded-s-control",
                        banded &&
                          (day === high || column === 6 || day === pageLast) &&
                          "rounded-e-control",
                      )}
                    >
                      <button
                        type="button"
                        data-day={day}
                        tabIndex={day === stop ? 0 : -1}
                        onClick={() => choose(day)}
                        onPointerEnter={() => pickingEnd && setPreview(day)}
                        onFocus={() => pickingEnd && setPreview(day)}
                        aria-current={isToday ? "date" : undefined}
                        aria-pressed={isSelected}
                        // Not `disabled`: a disabled button leaves the
                        // accessibility tree's reading order and cannot say
                        // *why* the day is missing. This one is still a day,
                        // named in full, that cannot be had.
                        aria-disabled={refused || undefined}
                        // The accessible name is the whole date, so a screen
                        // reader announces "21 Farvardin 1405" rather than
                        // "1" — and a mark that changes which day somebody
                        // picks is part of that name rather than a second
                        // thing to go looking for.
                        aria-label={name}
                        className={cn(
                          "text-theme-sm rounded-control flex items-center justify-center tabular-nums transition-colors",
                          // The cell grows only where a mark exists, so an
                          // unmarked picker is the same six states it was.
                          marked ? "h-12 w-12 flex-col gap-0.5 px-0.5" : "h-9 w-9",
                          "focus-visible:outline-ring focus-visible:outline-2 focus-visible:outline-offset-2",
                          // The token, not the token faded. `/60` put an
                          // outside day at #a3a9b6 on white — **2.35:1**, and
                          // 3.14:1 in dark — while `text-foreground-subtle`
                          // itself is 4.97:1 and still visibly a step back
                          // from the in-month days. An opacity is a colour
                          // nobody chose, and it is the shape found twelve
                          // times.
                          outside ? "text-foreground-subtle" : "text-foreground-muted",
                          // The Persian printed calendar's convention: the day
                          // off in red. The danger role is the one red the
                          // panel has, at the tier that clears AA as text.
                          isWeekend && !refused && "text-danger-strong",
                          // Struck through as well as quiet: a refused day is
                          // not told apart by colour alone.
                          refused
                            ? "text-foreground-subtle cursor-not-allowed line-through"
                            : !isSelected && "hover:bg-surface-raised hover:text-foreground",
                          isToday && !isSelected && "ring-border-strong ring-1 ring-inset",
                          banded && !isSelected && "text-foreground",
                          isSelected && "bg-primary text-on-primary",
                        )}
                      >
                        <span>{formatNumber(parts.day, { locale })}</span>
                        {/* Hidden from the tree because `label` is already in
                            the button's name: drawn and announced are the
                            same fact, and saying it twice is what makes a menu
                            of thirty days unreadable. */}
                        {marked && (
                          <span
                            aria-hidden="true"
                            className="text-theme-xs w-full truncate text-center leading-none font-normal opacity-80"
                          >
                            {mark?.node}
                          </span>
                        )}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  };

  return (
    <div
      ref={root}
      role="group"
      aria-label={props["aria-label"] ?? t("label")}
      className={className}
    >
      <div className={cn(pages.length > 1 && "flex flex-col gap-4 sm:flex-row sm:gap-6")}>
        {pages.map(month)}
      </div>

      {status && (
        <p
          role="status"
          aria-live="polite"
          className="text-theme-xs text-foreground-muted leading-prose mt-2"
        >
          {status}
        </p>
      )}

      {/* Its buttons are held at 24px, not left to the type, which drew
          them at 21. */}
      {footer && (
        <div className="border-border-strong mt-2 flex items-center justify-between gap-2 border-t pt-2">
          <button
            type="button"
            disabled={!today || !allowed(today)}
            onClick={() => {
              if (!today) return;
              show(today);
              choose(today);
            }}
            className="text-theme-xs text-primary-strong hover:bg-primary-subtle focus-visible:outline-ring rounded-control inline-flex min-h-(--target-min) items-center px-2 font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50 pointer-coarse:min-h-(--tap-target)"
          >
            {t("today")}
          </button>
          <button
            type="button"
            onClick={() => {
              if (range) props.onValueChange({ from: null, to: null });
              else props.onValueChange(null);
              setPickingEnd(false);
              setPreview(null);
              onDone?.();
            }}
            className="text-theme-xs text-foreground-subtle hover:text-foreground focus-visible:outline-ring rounded-control inline-flex min-h-(--target-min) items-center px-2 font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 pointer-coarse:min-h-(--tap-target)"
          >
            {t("clear")}
          </button>
        </div>
      )}
    </div>
  );
}

const NAV =
  "text-foreground-subtle hover:text-foreground focus-visible:outline-ring rounded-control flex h-8 w-8 items-center justify-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-40";
