"use client";

import { useLocale, useTranslations } from "next-intl";
import * as React from "react";

import { MissingValue } from "@/components/ui/missing-value";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";
import type { SeriesTone } from "@/lib/charts/palette";
import { sparklinePath, SPARKLINE_HEIGHT, SPARKLINE_WIDTH } from "@/components/ui/sparkline-path";

export interface SparklineProps extends Omit<
  React.ComponentPropsWithoutRef<"figure">,
  "children" | "title"
> {
  /** What is being plotted, already translated. Names the figure for a reader. */
  label: string;
  /**
   * The series, oldest first. Two points is the fewest that can be a trend;
   * an empty array is a record with nothing recorded yet and renders as a
   * stated absence.
   */
  points: readonly number[];
  /**
   * Meaning, not position. A trend the reader is being warned about is
   * `danger` whatever column it is in — the rule `Gauge` already records and
   * the one `dataviz` states as *never let a palette index decide meaning*.
   */
  tone?: SeriesTone;
  /** A currency or unit for the reading, passed to `formatNumber`. */
  unit?: string;
}

const TONE_CLASS: Record<SeriesTone, string> = {
  primary: "text-primary",
  info: "text-info",
  success: "text-success",
  warning: "text-warning",
  danger: "text-danger",
  neutral: "text-foreground-subtle",
};

/**
 * A trend in the space of a table cell, drawn without a chart library.
 *
 * **Deliberately not `ChartCanvas`, and the figure is the argument.**
 * ApexCharts is 149.8 KB gzipped in the largest single chunk this repo has,
 * and it is `dynamic()`-imported precisely so that a route without a chart on
 * it never pays. A list route with a trend column would pay it for every page
 * of records — and then instantiate one Apex chart per row, each an SVG of
 * several hundred nodes with its own resize observer, on a screen whose whole
 * purpose is scrolling. `performance-budget`'s point is that first load is
 * paid once and a list that stutters is paid a hundred times a day.
 *
 * `Gauge` made the same call first and wrote it down: *"deliberately SVG-free
 * and Apex-free: a gauge is two rectangles and a marker, and pulling in 149 KB
 * to draw them would be the opposite of what `performance-budget` asks."* A
 * sparkline is a line and one emphasised point, which is `dataviz`'s entire
 * definition of the form — *"no axes, no grid, and an emphasised endpoint —
 * that is the whole point"*.
 *
 * **What `ChartCanvas` still owns**, so the two are not a coin toss: a hover
 * tooltip, an entry animation, several series at once, and a full hidden data
 * table. Every one of those is right on a dashboard card and wrong in a table
 * cell — a tooltip on a row that scrolls out from under it, an animation
 * running fifty times at once, and fifty hidden data tables in one document.
 *
 * **The reading, not the picture, is what a screen reader gets.** `dataviz`:
 * *"a chart is not readable by a screen reader"*, and the missing alternative
 * is the most common finding in a real audit. A cell cannot afford a data
 * table per row, so it carries the sentence a trend actually answers — where
 * this series started and where it has got to — and the numbers go through
 * `src/lib/format.ts` like every other figure in the panel.
 *
 * ```tsx
 * <Sparkline label={t("column.trend")} points={row.weekly} tone="success" />
 * ```
 */
export const Sparkline = React.forwardRef<HTMLElement, SparklineProps>(function Sparkline(
  { label, points, tone = "primary", unit, className, ...props },
  ref,
) {
  const t = useTranslations("charts");
  const locale = useLocale();

  const [first] = points;
  const last = points.at(-1);
  if (first === undefined || last === undefined) {
    return <MissingValue reason={t("empty")} className={className} />;
  }

  const format = (value: number) =>
    formatNumber(value, unit ? { locale, style: "currency", currency: unit } : { locale });

  const geometry = sparklinePath(points);
  const reading = t("sparkline-reading", {
    label,
    from: format(first),
    to: format(last),
  });

  return (
    <figure ref={ref} {...props} className={cn("flex items-center", TONE_CLASS[tone], className)}>
      <svg
        width={SPARKLINE_WIDTH}
        height={SPARKLINE_HEIGHT}
        viewBox={`0 0 ${SPARKLINE_WIDTH} ${SPARKLINE_HEIGHT}`}
        // Decoration: the whole of what it says is in the caption below, and
        // an SVG announced beside a sentence that repeats it is noise.
        aria-hidden="true"
        // Fixed pixels rather than a percentage, so nothing is stretched. A
        // sparkline whose horizontal scale follows the column width would
        // change shape when an operator drags a column edge — the same series
        // reading as two different trends — and `preserveAspectRatio="none"`
        // would turn the endpoint marker into an ellipse.
        className="overflow-visible"
      >
        <polyline
          points={geometry.line}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* The emphasised endpoint `dataviz` asks for: where the series has
            got to is the one point a reader is looking for. */}
        <circle cx={geometry.last.x} cy={geometry.last.y} r="2" fill="currentColor" />
      </svg>
      <figcaption className="sr-only">{reading}</figcaption>
    </figure>
  );
});

export default Sparkline;
