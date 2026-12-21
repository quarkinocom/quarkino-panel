"use client";

import * as React from "react";

import { StatCard, type StatCardProps } from "@/components/ui/stat-card";
import { statRowSize } from "@/components/ui/stat-row-size";
import { cn } from "@/lib/cn";

export interface StatRowItem extends Omit<StatCardProps, "size"> {
  /** Stable across renders; the key and nothing a reader sees. */
  id: string;
}

export interface StatRowProps extends Omit<React.ComponentPropsWithoutRef<"div">, "children"> {
  items: readonly StatRowItem[];
  /** Every card is its loading shape, for the first load. */
  loading?: boolean;
}

/**
 * A row of stat cards that holds its shape on a phone.
 *
 * It is a wrapping flex row and not a grid, because the three rules are
 * exactly what flex-wrap does with a basis: each card asks for 150px
 * (`min-w-37.5`) and no less, so **no card is narrower than 150px**; the cards
 * on a line share what is left (`grow`), so a card alone on its line — the last
 * one of an odd count — takes the whole line; and a 390px phone holds two of
 * them (2 × 150px and a gap fit in 358px), so **two to a row**. Below about
 * 312px of room it is one to a row rather than a card squeezed under 150px.
 *
 * **One figure size for the row.** `statRowSize` looks at every figure and the
 * card renders the size it is handed, so money long enough to need the smaller
 * size makes the whole row smaller rather than one card.
 *
 * Not `SummaryStrip`: that is the band above a list, with a scope, a partial
 * state and a server that resolved the figures. This is the plain row of
 * `StatCard`s on a record or a page.
 */
export const StatRow = React.forwardRef<HTMLDivElement, StatRowProps>(function StatRow(
  { items, loading = false, className, ...props },
  ref,
) {
  const size = statRowSize(items);
  return (
    <div ref={ref} {...props} className={cn("flex flex-wrap gap-3", className)}>
      {items.map(({ id, ...card }) => (
        <StatCard
          key={id}
          {...card}
          size={size}
          loading={loading}
          className="min-w-37.5 grow basis-37.5"
        />
      ))}
    </div>
  );
});
