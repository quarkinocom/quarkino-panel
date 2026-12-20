"use client";

import { ChevronRight, Hash, MoreHorizontal } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DEFAULT_BOUNDARIES,
  DEFAULT_SIBLINGS,
  clampPage,
  fitPagination,
  paginationWindow,
  type PaginationMeasure,
  parsePageInput,
} from "@/components/ui/pagination-window";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";
import { m } from "@/lib/motion";

/**
 * Which page of a list the operator is on, and how they get to another one.
 *
 * **It does not page anything.** It takes the page it is on, how many there
 * are, and a callback — the same line `DataTable` draws between the control and
 * the query, so one component works against a backend, the fixtures and a
 * catalogue cell without knowing the difference.
 *
 * Four treatments, from three sources the owner supplied plus the closed state
 * one of them never had:
 *
 * - `pill` and `underline` draw the page numbers, windowed. They differ in how
 *   loudly the current page is marked, which is a real choice in a busy toolbar
 *   and not only decoration.
 * - `compact` is the arrows and a `Page 12 of 48` readout, for a list with more
 *   pages than a row of numbers can honestly hold.
 * - `jump` is `compact` whose readout opens into a page input, which is the only
 *   way to reach page 31 of 48 without pressing Next nineteen times.
 *
 * **`pill` paints its own background rather than sliding one behind the label.**
 * The source animated a filled `layoutId` element positioned behind the number,
 * and a colour painted by a *sibling* is invisible to a contrast checker, which
 * then measures white-on-primary against the bar and calls it a failure — the
 * exact case `component-port` warns about. `underline` keeps the shared-layout
 * animation, because an underline carries no text and so has nothing to fail.
 */

export type PaginationVariant = "pill" | "underline" | "compact" | "jump";

export interface PaginationProps extends Omit<
  React.ComponentPropsWithoutRef<"nav">,
  "onChange" | "children"
> {
  /** The page being shown. Clamped, so a stale value out of range cannot draw a broken row. */
  page: number;
  /** How many there are. `pageCount` from `@/lib/api/list-query` derives it from a total. */
  pageCount: number;
  onPageChange: (page: number) => void;
  variant?: PaginationVariant;
  /** Pages either side of the current one, in the numbered treatments. */
  siblings?: number;
  /** Pages pinned at each end, so the first and last are always one click away. */
  boundaries?: number;
  /** A page is in flight. Every control disables, the way `Button loading` does. */
  busy?: boolean;
  /**
   * The navigation's accessible name. Defaults to the translated "Pagination";
   * a screen with two pagers has to distinguish them itself.
   */
  label?: string;
}

/**
 * Every target grows to 44px on a coarse pointer, and the gaps to 8.
 *
 * `responsive`'s numbers, not a preference — and the reason it is the **drawn**
 * size rather than `Checkbox`'s invisible hit slop is that these targets are
 * adjacent. Slop on a row of neighbours overlaps, which turns a correct tap
 * into the next page's. The sources drew 36 and 40px controls and stopped
 * there; the row wraps a line earlier on a phone as a result, which is the
 * trade `responsive` asks for — reshape rather than shrink.
 */
export function Pagination({
  page,
  pageCount,
  onPageChange,
  variant = "pill",
  siblings = DEFAULT_SIBLINGS,
  boundaries = DEFAULT_BOUNDARIES,
  busy = false,
  label,
  className,
  ...props
}: PaginationProps) {
  const t = useTranslations("pagination");
  const locale = useLocale();

  const last = Math.max(1, Math.trunc(pageCount) || 1);
  const current = clampPage(page, last);
  const numbered = variant === "pill" || variant === "underline";

  const atStart = current <= 1;
  const atEnd = current >= last;

  const previousRef = React.useRef<HTMLButtonElement>(null);
  const nextRef = React.useRef<HTMLButtonElement>(null);

  /**
   * Which arrow to rescue focus to, decided **at click time**.
   *
   * The same problem `DataTable`'s pager solves and for the same reason: press
   * Next until it disables itself and the browser drops focus to the top of the
   * document, so the operator's next Tab starts the page again. Reading
   * `document.activeElement` in an effect cannot work — the browser blurs a
   * focused element the instant it becomes disabled, during the commit — so the
   * decision is made on the click and carried out when the page lands.
   */
  const rescue = React.useRef<"previous" | "next" | null>(null);
  React.useEffect(() => {
    const target = rescue.current;
    if (!target) return;
    rescue.current = null;
    (target === "previous" ? previousRef : nextRef).current?.focus();
  }, [current, atStart, atEnd]);

  /**
   * The room this pager has, and what its numbered row measured.
   *
   * Measured on the nav, which takes the width of its container: the row
   * changes length when the window narrows, and a box sized by its own content
   * would then report the narrower row as all the room there is. State set
   * from the observer's callback rather than an effect, and read back through
   * `fitPagination` during render — the observer fires once on `observe`, so
   * the first measurement arrives without a render of its own.
   */
  const navRef = React.useRef<HTMLElement>(null);
  const barRef = React.useRef<HTMLDivElement>(null);
  const listRef = React.useRef<HTMLUListElement>(null);
  const [room, setRoom] = React.useState<{ available: number; measure: PaginationMeasure } | null>(
    null,
  );
  React.useEffect(() => {
    const nav = navRef.current;
    if (!nav || !numbered || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      const available = nav.getBoundingClientRect().width;
      const bar = barRef.current;
      const list = listRef.current;
      const first = list?.querySelector("li");
      setRoom((previous) => {
        // The readout has no page buttons to measure, so it keeps what the
        // numbered row measured last — which is what stepping back up needs.
        const measure =
          bar && list && first
            ? {
                fixed: bar.getBoundingClientRect().width - list.getBoundingClientRect().width,
                slot: first.getBoundingClientRect().width,
                gap: parseFloat(getComputedStyle(list).columnGap) || 0,
              }
            : previous?.measure;
        return measure ? { available, measure } : previous;
      });
    });
    observer.observe(nav);
    return () => observer.disconnect();
  }, [numbered]);

  const fit = room
    ? fitPagination(room.available, room.measure, last, { siblings, boundaries })
    : { siblings, readout: false };

  const go = (next: number) => {
    const wanted = clampPage(next, last);
    if (wanted !== current) onPageChange(wanted);
  };

  return (
    <nav
      ref={navRef}
      aria-label={label ?? t("label")}
      className={cn("flex min-w-0 flex-wrap items-center justify-center gap-2", className)}
      {...props}
    >
      <div
        ref={barRef}
        className="border-border bg-surface shadow-theme-xs rounded-surface flex max-w-full min-w-0 items-center gap-1 border p-1.5"
      >
        <Arrow
          ref={previousRef}
          back
          label={t("previous")}
          disabled={atStart || busy}
          onClick={() => {
            if (current - 1 <= 1) rescue.current = "next";
            go(current - 1);
          }}
        />

        {numbered && !fit.readout ? (
          <PageList
            listRef={listRef}
            current={current}
            last={last}
            siblings={fit.siblings}
            boundaries={boundaries}
            busy={busy}
            variant={variant}
            locale={locale}
            onPage={go}
          />
        ) : (
          <Readout
            current={current}
            last={last}
            busy={busy}
            // The numbered row's last resort is `compact`: it was asked for
            // numbers, not for an input.
            editable={variant === "jump"}
            onPage={go}
          />
        )}

        <Arrow
          ref={nextRef}
          label={t("next")}
          disabled={atEnd || busy}
          onClick={() => {
            if (current + 1 >= last) rescue.current = "previous";
            go(current + 1);
          }}
        />
      </div>

      {/* Politely: the operator asked for the page, so its arrival is no
          surprise — but somebody who never moved focus off the arrow needs to
          be told that anything happened at all. */}
      <p aria-live="polite" className="sr-only">
        {t("page-of", { page: current, pages: last })}
      </p>
    </nav>
  );
}

/* ---- The numbered row ---------------------------------------------------- */

interface PageListProps {
  listRef: React.Ref<HTMLUListElement>;
  current: number;
  last: number;
  siblings: number;
  boundaries: number;
  busy: boolean;
  variant: "pill" | "underline";
  locale: string;
  onPage: (page: number) => void;
}

function PageList({
  listRef,
  current,
  last,
  siblings,
  boundaries,
  busy,
  variant,
  locale,
  onPage,
}: PageListProps) {
  const t = useTranslations("pagination");
  /**
   * The shared-layout id, scoped to this instance.
   *
   * The source declared it as a module-level constant, so two pagers on one page
   * share it and the underline flies across the screen between them. The
   * catalogue puts twenty-four of these on one page, which is where that stops
   * being theoretical.
   */
  const indicator = React.useId();
  const slots = paginationWindow(current, last, { siblings, boundaries });

  return (
    /* The row **wraps** rather than scrolling or overflowing, and the whole
       chain above it carries `min-w-0` so it is allowed to. Now that is
       the last resort rather than the answer: the window narrows first, then
       the numbers give way to the readout, and only a row too narrow for
       `Page 7 of 12` between two arrows wraps at all.
       Measured: seven slots and two arrows is 370px, and the catalogue's own
       preview frame is 296px — so the bar hung out of its container before
       anything narrower than a laptop was involved, and `responsive` is flat
       that the page body never scrolls sideways. A scroller was the other
       option and is worse here: `overflow` clips `outline-offset-2`, so the
       focus ring of the button you are on disappears into the edge. */
    /* The gap grows with the targets, and that is the other half of
       `responsive`'s rule: at least 8px between adjacent ones, because two
       correctly sized buttons touching each other are still one mis-tap. It is
       spacing rather than a size, so nothing on `Button` could carry it. */
    <ul
      ref={listRef}
      className="flex min-w-0 flex-wrap items-center justify-center gap-1 pointer-coarse:gap-2"
    >
      {slots.map((slot) =>
        slot.kind === "gap" ? (
          <li
            key={slot.key}
            aria-hidden="true"
            // `aria-hidden`, and not a control at all: it is the slot the
            // pages either side of the ellipsis would occupy, and it matches
            // their size so the row does not change length when the window
            // over the pages moves.
            className="text-foreground-subtle flex size-9 items-center justify-center pointer-coarse:size-(--tap-target)"
          >
            <MoreHorizontal className="size-4" />
          </li>
        ) : (
          <li key={slot.page} className="relative">
            <button
              type="button"
              disabled={busy}
              aria-current={slot.page === current ? "page" : undefined}
              aria-label={t("page", { page: slot.page })}
              onClick={() => onPage(slot.page)}
              className={cn(
                "focus-visible:outline-ring rounded-control relative flex size-9 items-center justify-center text-sm font-medium tabular-nums transition-colors pointer-coarse:size-(--tap-target)",
                "focus-visible:outline-2 focus-visible:outline-offset-2",
                "disabled:cursor-not-allowed disabled:opacity-40",
                slot.page === current
                  ? variant === "pill"
                    ? "bg-primary text-on-primary"
                    : "text-foreground font-semibold"
                  : "text-foreground-muted hover:bg-surface-raised hover:text-foreground",
              )}
            >
              {formatNumber(slot.page, { locale })}
            </button>
            {variant === "underline" && slot.page === current && (
              <m.span
                layoutId={indicator}
                transition={{ type: "spring", bounce: 0.3, duration: 0.6 }}
                aria-hidden="true"
                className="bg-primary pointer-events-none absolute inset-x-1.5 bottom-0.5 h-0.5 rounded-full"
              />
            )}
          </li>
        ),
      )}
    </ul>
  );
}

/* ---- The readout, and the page input inside it --------------------------- */

interface ReadoutProps {
  current: number;
  last: number;
  busy: boolean;
  editable: boolean;
  onPage: (page: number) => void;
}

/**
 * `Page 12 of 48`, and — in the `jump` treatment — the input it opens into.
 *
 * The source hung `onBlur={() => setIsEditing(false)}` on the input and put a
 * submit button beside it. Pressing that button blurs the input, which unmounts
 * the form, so the click lands on nothing: **the source's own submit button
 * cannot work.** Focus moving *inside* this control does not close it, which is
 * what `relatedTarget` is for; focus leaving it abandons the edit, and so does
 * Escape, which also puts focus back where it came from.
 *
 * It opens on click and deliberately not on focus. Closing returns focus to the
 * trigger, and a trigger that opened on focus would reopen itself the moment it
 * got it back.
 */
function Readout({ current, last, busy, editable, onPage }: ReadoutProps) {
  const t = useTranslations("pagination");
  const locale = useLocale();
  const [editing, setEditing] = React.useState(false);
  const [draft, setDraft] = React.useState("");
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const returnFocus = React.useRef(false);
  const inputId = React.useId();

  React.useEffect(() => {
    if (editing || !returnFocus.current) return;
    returnFocus.current = false;
    triggerRef.current?.focus();
  }, [editing]);

  const close = ({ focusTrigger }: { focusTrigger: boolean }) => {
    returnFocus.current = focusTrigger;
    setEditing(false);
  };

  const reading = t("page-of", { page: current, pages: last });

  if (!editable) {
    return (
      <span className="text-foreground-muted flex min-w-36 justify-center px-3 text-sm tabular-nums">
        {reading}
      </span>
    );
  }

  if (!editing) {
    return (
      <button
        ref={triggerRef}
        type="button"
        disabled={busy}
        aria-expanded={false}
        onClick={() => {
          // The page it opens on, in the digits the rest of the panel is
          // already showing. `String(current)` seeded a Latin `3` into a field
          // surrounded by Persian ones — which is the moment an operator stops
          // trusting the control. Ungrouped, because a separator in a field
          // somebody is about to retype is one more thing to delete;
          // `parsePageInput` reads it back with or without.
          setDraft(formatNumber(current, { locale, useGrouping: false }));
          setEditing(true);
        }}
        className={cn(
          "text-foreground-muted hover:bg-surface-raised hover:text-foreground focus-visible:outline-ring rounded-control flex min-w-36 items-center justify-center gap-1.5 px-3 py-1.5 text-sm tabular-nums transition-colors pointer-coarse:min-h-(--tap-target)",
          "focus-visible:outline-2 focus-visible:outline-offset-2",
          "disabled:cursor-not-allowed disabled:opacity-40",
        )}
      >
        {reading}
        <Hash aria-hidden="true" className="size-3.5 shrink-0" />
        <span className="sr-only">{t("jump-hint")}</span>
      </button>
    );
  }

  return (
    <form
      className="flex min-w-36 items-center justify-center gap-1.5 px-1"
      onSubmit={(event) => {
        event.preventDefault();
        const wanted = parsePageInput(draft, last);
        close({ focusTrigger: true });
        if (wanted !== null) onPage(wanted);
      }}
      onBlur={(event) => {
        if (event.currentTarget.contains(event.relatedTarget)) return;
        close({ focusTrigger: false });
      }}
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.stopPropagation();
        close({ focusTrigger: true });
      }}
    >
      <Input
        id={inputId}
        autoFocus
        inputMode="numeric"
        autoComplete="off"
        aria-label={t("jump-label", { pages: last })}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        className="h-9 w-16 px-2 text-center text-sm tabular-nums pointer-coarse:h-(--tap-target)"
      />
      {/* `h-9` to match the field beside it, and no coarse class of its own
         : `Button`'s base carries `pointer-coarse:min-h-(--tap-target)`, and a
          minimum outranks the height this sets. Measured before and after —
          44px on a finger either way. */}
      <Button type="submit" variant="outline" size="sm" className="h-9 shrink-0 px-3">
        {t("jump-submit")}
      </Button>
    </form>
  );
}

/* ---- The arrows ---------------------------------------------------------- */

interface ArrowProps extends React.ComponentPropsWithoutRef<"button"> {
  label: string;
  back?: boolean;
}

/**
 * One glyph for both directions, mirrored by the writing direction — the
 * repo's established pattern, and one of the few glyphs `a11y-rtl` says must
 * mirror. The source imported shadcn's physical `PaginationPrevious`.
 *
 * **A bare button, and it stays one now that `Button` has a `size="icon"`
 *** — unlike `MediaField`'s strip action, which was the same recipe and
 * became one. The difference is what it stands beside: the page numbers are
 * not buttons this primitive could ever draw. They carry `aria-current="page"`,
 * they take the `pill` / `underline` treatment off the component's own variant,
 * and they fade to 40% when the list is busy. An arrow that fades to `Button`'s
 * 50% beside them would trade one inconsistency across the repo for a worse one
 * inside a single control, where both are on screen at once.
 *
 * So the `pointer-coarse:size-(--tap-target)` here is not a copy of the floor — it is the
 * family's own square, and the two page-number siblings below carry it for the
 * same reason.
 */
const Arrow = React.forwardRef<HTMLButtonElement, ArrowProps>(function Arrow(
  { label, back, className, ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type="button"
      {...props}
      className={cn(
        "text-foreground-muted hover:bg-surface-raised hover:text-foreground focus-visible:outline-ring rounded-control flex size-9 shrink-0 items-center justify-center transition-colors pointer-coarse:size-(--tap-target)",
        "focus-visible:outline-2 focus-visible:outline-offset-2",
        "disabled:cursor-not-allowed disabled:opacity-40",
        className,
      )}
    >
      <ChevronRight
        aria-hidden="true"
        className={cn("size-4 rtl:-scale-x-100", back && "-scale-x-100 rtl:scale-x-100")}
      />
      <span className="sr-only">{label}</span>
    </button>
  );
});
