import * as React from "react";

import { scrollRegionWhen } from "@/components/ui/scroll-region";
import { cn } from "@/lib/cn";

/**
 * Whether the parts below draw the panel's table or nothing at all.
 *
 * Styled by default, because a primitive that adds no classes is how every
 * hand-built table restyled itself from zero — and how the demo's ended up on
 * `gray-*` and `bg-white` with ten gates green over it. `unstyled` is for a
 * component that owns its own geometry, which in the base is `DataTable`: its
 * row height is measured for the virtualiser, and a default padding arriving
 * underneath it would move every row it has.
 */
const TableStyleContext = React.createContext(true);

export interface TableProps extends React.ComponentPropsWithoutRef<"table"> {
  /** Draw nothing; the caller styles every part. `DataTable` is the one that does. */
  unstyled?: boolean;
}

export const Table = React.forwardRef<HTMLTableElement, TableProps>(function Table(
  { className, unstyled = false, ...props },
  ref,
) {
  return (
    <TableStyleContext.Provider value={!unstyled}>
      <table
        ref={ref}
        {...props}
        className={cn("min-w-full", !unstyled && "text-theme-sm caption-top", className)}
      />
    </TableStyleContext.Provider>
  );
});

export const TableHeader = React.forwardRef<
  HTMLTableSectionElement,
  React.ComponentPropsWithoutRef<"thead">
>(function TableHeader({ className, ...props }, ref) {
  const styled = React.useContext(TableStyleContext);
  // The card's own fill, as the boards draw it, with the row's rule beneath:
  // the same fill `TableScroll` gives a pinned header cell, so a pinned column
  // and the header it sits in are one colour. The token turns with the theme.
  return <thead ref={ref} {...props} className={cn(styled && "bg-surface", className)} />;
});

export const TableBody = React.forwardRef<
  HTMLTableSectionElement,
  React.ComponentPropsWithoutRef<"tbody">
>(function TableBody({ className, ...props }, ref) {
  const styled = React.useContext(TableStyleContext);
  // The last row's rule would sit on the frame's own edge and read as a
  // double line.
  return (
    <tbody
      ref={ref}
      {...props}
      className={cn(styled && "[&>tr:last-child]:border-b-0", className)}
    />
  );
});

export const TableRow = React.forwardRef<HTMLTableRowElement, React.ComponentPropsWithoutRef<"tr">>(
  function TableRow({ className, ...props }, ref) {
    const styled = React.useContext(TableStyleContext);
    return (
      <tr
        ref={ref}
        {...props}
        className={cn(
          styled && [
            "border-border border-b transition-colors",
            // Hover follows the pointer across a wide row, which is the whole
            // of what it is for; it is not a selection.
            "hover:bg-surface-raised",
            // The selection is. `data-state="selected"` is the hook the
            // caller sets, the attribute Radix and TanStack both use for it,
            // and it outranks the hover so a selected row does not look
            // unselected under the pointer.
            "data-[state=selected]:bg-primary-subtle",
          ],
          className,
        )}
      />
    );
  },
);

/**
 * `numeric` is the alignment the eye needs to compare a column of figures:
 * against the end, in tabular digits, so a column of amounts lines up on its
 * last digit and does not jitter when a value refreshes. `text-end` rather than
 * `text-right`, because in a Persian table the end is the left.
 */
const numericCell = "text-end tabular-nums";

export interface TableHeadProps extends React.ComponentPropsWithoutRef<"th"> {
  /** Aligns the heading with a `numeric` column under it. */
  numeric?: boolean;
}

/**
 * A column's heading. `scope="col"` unless the caller says otherwise, which is
 * what lets a screen reader announce the heading with each cell under it.
 * A row heading is `<TableHead scope="row">`.
 */
export const TableHead = React.forwardRef<HTMLTableCellElement, TableHeadProps>(function TableHead(
  { numeric = false, scope = "col", className, ...props },
  ref,
) {
  const styled = React.useContext(TableStyleContext);
  return (
    <th
      ref={ref}
      scope={scope}
      {...props}
      className={cn(
        styled && "text-theme-xs text-foreground-subtle px-4 py-3 text-start font-medium",
        numeric && numericCell,
        className,
      )}
    />
  );
});

export interface TableCellProps extends React.ComponentPropsWithoutRef<"td"> {
  /** A figure: aligned to the end, in tabular digits. */
  numeric?: boolean;
}

export const TableCell = React.forwardRef<HTMLTableCellElement, TableCellProps>(function TableCell(
  { numeric = false, className, ...props },
  ref,
) {
  const styled = React.useContext(TableStyleContext);
  return (
    <td
      ref={ref}
      {...props}
      className={cn(
        styled && "text-foreground-muted px-4 py-3 align-middle",
        numeric && numericCell,
        numeric && styled && "text-foreground",
        className,
      )}
    />
  );
});

export interface TableCaptionProps extends React.ComponentPropsWithoutRef<"caption"> {
  /**
   * Keep the name for a screen reader and draw nothing, where a heading above
   * the table already says what it is. The caption still has to exist:
   * `a11y-rtl` asks every table to be named, and a caption is the name a table
   * carries with it.
   */
  visuallyHidden?: boolean;
}

export const TableCaption = React.forwardRef<HTMLTableCaptionElement, TableCaptionProps>(
  function TableCaption({ visuallyHidden = false, className, ...props }, ref) {
    const styled = React.useContext(TableStyleContext);
    return (
      <caption
        ref={ref}
        {...props}
        className={cn(
          visuallyHidden
            ? "sr-only"
            : styled && "text-theme-xs text-foreground-subtle px-4 pb-3 text-start",
          className,
        )}
      />
    );
  },
);

export interface TableScrollProps extends React.ComponentPropsWithoutRef<"div"> {
  /**
   * Freezes the first cell of every row against the leading edge, so a row
   * being read sideways never loses the thing that says which row it is.
   */
  pinFirstColumn?: boolean;
  /**
   * Draws the table as the list surface: a card with its own edge, so its rows
   * do not sit on the page's ground with only a pinned column filled in. For a
   * table that stands on the page; one already inside a card or a dialog has
   * an edge and leaves it off.
   */
  framed?: boolean;
  /**
   * What the table is — the name its tab stop is announced by, and required
   *. Usually the table's own caption.
   */
  label: string;
  /**
   * Whether the box is a tab stop. On by default, because a box that scrolls
   * and cannot be focused is one a keyboard never sees the end of. Off where
   * the caller has a better answer — `DataTable` when it is not windowing,
   * whose every row and control is already in the tab order — and then the box
   * is neither a stop nor a landmark.
   */
  focusable?: boolean;
}

/**
 * The container a wide table scrolls inside.
 *
 * The rule it enforces is that **the page body never scrolls sideways**. A
 * table that overflows the document takes the whole layout with it, and on a
 * phone that turns every vertical scroll into a fight.
 *
 * Pinning is a container-level trick rather than a per-cell class so a caller
 * cannot apply it to four rows and forget the fifth.
 */
export const TableScroll = React.forwardRef<HTMLDivElement, TableScrollProps>(function TableScroll(
  { className, pinFirstColumn, framed, label, focusable = true, ...props },
  ref,
) {
  return (
    <div
      ref={ref}
      /**
       * Focusable, because it scrolls.
       *
       * A region that scrolls and cannot be focused can be scrolled with a
       * pointer and not with a keyboard — a table wider than its column that
       * a keyboard user simply cannot see the end of. A tab stop is the
       * standard remedy and the one axe's `scrollable-region-focusable` asks
       * for; the cost is one tab stop per table, which is what buys the other
       * half of the table. And a stop is a named region, so it says which
       * table it is.
       */
      {...scrollRegionWhen(focusable, label)}
      {...props}
      className={cn(
        // `relative` makes the scroller the containing block for anything
        // absolutely positioned in a cell — an `sr-only` note above all —
        // which is what lets it clip them. Without it they escape the scroll
        // box and widen the page.
        "custom-scrollbar focus-visible:outline-ring relative max-w-full overflow-x-auto focus-visible:outline-2 focus-visible:outline-offset-2",
        framed && "border-border bg-surface rounded-surface border",
        pinFirstColumn && [
          "[&_tr>*:first-child]:z-raised [&_tr>*:first-child]:sticky [&_tr>*:first-child]:start-0",
          "[&_thead_tr>*:first-child]:bg-surface [&_tbody_tr>*:first-child]:bg-surface",
        ],
        className,
      )}
    />
  );
});

export interface ResponsiveTableProps {
  /**
   * The phone rendering. One card per row, carrying the two or three fields
   * that identify it plus its status — the rest belongs on the detail page.
   */
  cards: React.ReactNode;
  /** The `lg`-and-up rendering: the real table. */
  children: React.ReactNode;
  className?: string;
}

/**
 * A table on a desktop, a list of cards on a phone.
 *
 * Both renderings are written by the caller, deliberately. A component cannot
 * know which two of eleven columns identify a row, and one that guesses
 * produces a card showing an id and a timestamp. `responsive` is clear that
 * reshaping means changing the presentation; a component that could do this
 * automatically would only be shrinking.
 *
 * ```tsx
 * <ResponsiveTable cards={rows.map((row) => <RowCard key={row.id} row={row} />)}>
 *   <TableScroll pinFirstColumn>
 *     <Table>…</Table>
 *   </TableScroll>
 * </ResponsiveTable>
 * ```
 *
 * Switched with CSS rather than a media-query hook, because a hook does not
 * know the viewport during server rendering and would hydrate into whichever
 * branch it guessed wrong. `display: none` also removes the hidden branch from
 * the accessibility tree, so a screen reader gets one table, not two.
 *
 * The cost is that both branches are in the DOM. Fine for a page of rows;
 * if a list ever gets long enough for that to matter, that list needs
 * virtualisation more than it needs this.
 */
export function ResponsiveTable({ cards, children, className }: ResponsiveTableProps) {
  return (
    <div className={className}>
      <div className="space-y-3 lg:hidden">{cards}</div>
      <div className="hidden lg:block">{children}</div>
    </div>
  );
}
