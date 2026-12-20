import * as React from "react";

import { cn } from "@/lib/cn";

/**
 * Two, or three. Never four.
 *
 * The count the sixteen screens this came from actually contain is two to
 * four, and the four-figure one is named as a defect: *"a cell holding
 * four labelled figures is a table inside a table. It is unreadable at a
 * glance and impossible to sort by. Some of those figures are columns; some
 * belong on a detail page."*
 */
export const FIGURE_LIMIT = 3;

export interface Figure {
  /** What this figure is, already translated. Short — it sits beside the value. */
  label: string;
  /**
   * The figure itself, already formatted.
   *
   * A node rather than a number, because the formatting is not this
   * component's to decide: `NumberValue` pairs a compact reading with an exact
   * one, and `src/lib/format.ts` owns every currency, percentage and byte
   * count in the panel. **Where there is no value, pass a `MissingValue`** —
   * an absent figure is a fact about the record and a blank is not.
   */
  value: React.ReactNode;
}

export interface FigureStackProps extends Omit<React.ComponentPropsWithoutRef<"dl">, "children"> {
  figures: readonly Figure[];
}

/**
 * Two or three labelled figures about one record, in the space of one cell.
 *
 * A price and its discount, a count sent and a count failed, a size limit and
 * the kinds it applies to — five of the sixteen screens have a column like
 * this, and every one of ours would otherwise have written the markup by hand.
 *
 * **The layout is deliberately not a table**, and that is the whole design.
 * Each pair reads *label value* on its own line and the values are **not**
 * aligned into a column. Aligning them is what makes four of them look like a
 * legitimate little table and therefore reasonable; leaving them ragged makes
 * four of them look like what they are — which is the second half of the
 * answer to the third defect, the first half being that the fourth throws.
 *
 * A `<dl>`, because that is what this is: terms and the values against them.
 * A screen reader then announces the pairing rather than six loose strings.
 *
 * ```tsx
 * <FigureStack
 *   figures={[
 *     { label: t("amount.net"), value: <NumberValue value={row.net} currency={row.currency} /> },
 *     { label: t("amount.tax"), value: <NumberValue value={row.tax} currency={row.currency} /> },
 *   ]}
 * />
 * ```
 *
 * **Do not put `truncate` on the column as well.** `DataTable` implements that
 * as `white-space: nowrap` on a wrapper, which would fold the pairs onto one
 * line and clip them with no ellipsis. The labels clip themselves.
 */
export const FigureStack = React.forwardRef<HTMLDListElement, FigureStackProps>(
  function FigureStack({ figures, className, ...props }, ref) {
    assertFigureLimit(figures.length);

    return (
      <dl ref={ref} {...props} className={cn("flex min-w-0 flex-col gap-0.5", className)}>
        {figures.map((figure, index) => (
          <div key={index} className="flex min-w-0 items-baseline gap-1.5">
            {/* The label loses the fight for width and the figure loses none.
                `Progress` settled this once already, measured: at a narrow
                width a wrapped Persian label broke the reading across two
                lines, and a number split over two lines is not a number. A
                clipped label is still recognisable; a clipped figure is a
                wrong figure. */}
            <dt
              className="text-theme-xs text-foreground-subtle min-w-0 truncate"
              title={figure.label}
            >
              {figure.label}
            </dt>
            <dd className="text-theme-sm text-foreground shrink-0 font-medium tabular-nums">
              {figure.value}
            </dd>
          </div>
        ))}
      </dl>
    );
  },
);

/**
 * The fourth figure throws.
 *
 * Development throws, production warns — exactly what `assertSeriesLimit` does
 * for a seventh chart series, and for the same reason: a ceiling that is only
 * written down is a ceiling nobody meets. A cell going blank in front of an
 * operator because the data grew a field is worse than a cell that is one
 * figure too dense, so production is told rather than broken.
 *
 * The message names the way out rather than the rule, because the way out is
 * the part a caller cannot work out from a stack trace.
 */
export function assertFigureLimit(count: number): void {
  if (count <= FIGURE_LIMIT) return;
  const message =
    `A FigureStack has ${count} figures and holds ${FIGURE_LIMIT}. Past three, a cell is a ` +
    `table inside a table: nobody can read it at a glance and nobody can sort by it. Give the ` +
    `figure a column of its own, or move it to the record's page.`;
  if (process.env.NODE_ENV !== "production") throw new Error(message);
  console.warn(message);
}

export default FigureStack;
