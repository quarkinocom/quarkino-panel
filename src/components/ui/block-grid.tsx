import * as React from "react";

import { cn } from "@/lib/cn";

/** The widths a block may take, in twelfths of the row. */
export type BlockSpan = 4 | 6 | 8 | 12;

/**
 * Written out in full rather than built as `lg:col-span-${span}`: Tailwind
 * finds a class by reading the source, and an interpolated one is never in it.
 */
const SPAN: Record<BlockSpan, string> = {
  4: "lg:col-span-4",
  6: "lg:col-span-6",
  8: "lg:col-span-8",
  12: "lg:col-span-12",
};

export type BlockGridProps = React.ComponentPropsWithoutRef<"div">;

/**
 * The page body of a screen that is not a list, a record or a form: a
 * twelve-column grid its blocks lay themselves on.
 *
 * One column below `lg`, whatever the spans say. A block of four is 256px at
 * the width of a tablet held upright, and none of the things that go in one — a
 * table, a chart, a timeline — is readable there, so a phone and a tablet get
 * the stack and the spans mean something from `lg` up.
 *
 * It lays blocks out and nothing else. What a block *is* stays the caller's:
 * a `Card`, a `Section`, a `FactList` in a card. Nor is it `DashboardGrid`,
 * which is reorderable and persists a layout; the spans here are fixed by the
 * screen's author and no operator moves them.
 *
 * ```tsx
 * <BlockGrid>
 *   <BlockGridItem span={8}><Card>…</Card></BlockGridItem>
 *   <BlockGridItem span={4}><Card>…</Card></BlockGridItem>
 * </BlockGrid>
 * ```
 */
export const BlockGrid = React.forwardRef<HTMLDivElement, BlockGridProps>(function BlockGrid(
  { className, ...props },
  ref,
) {
  return (
    <div
      ref={ref}
      {...props}
      className={cn("grid grid-cols-1 gap-4 lg:grid-cols-12 lg:gap-6", className)}
    />
  );
});

export interface BlockGridItemProps extends React.ComponentPropsWithoutRef<"div"> {
  /** Twelfths of the row on `lg` and up. Default the whole row. */
  span?: BlockSpan;
}

/**
 * One block's cell. `min-w-0` is not decoration: a grid item's automatic
 * minimum is its content, so a wide table inside a block of four would
 * otherwise push its column wider than the span it was given.
 */
export const BlockGridItem = React.forwardRef<HTMLDivElement, BlockGridItemProps>(
  function BlockGridItem({ span = 12, className, ...props }, ref) {
    return <div ref={ref} {...props} className={cn("min-w-0", SPAN[span], className)} />;
  },
);
