/**
 * The data table every chart carries.
 *
 * `dataviz`: *"A chart is not readable by a screen reader"*, and the missing
 * alternative is **the most common finding in a real audit**. A summary
 * sentence would be cheaper and would not survive a reader asking "what was
 * March?", so every chart renders its own series as a table — visually hidden,
 * and the same numbers the plot drew.
 *
 * Pure, so the shape can be tested without a canvas.
 */

export interface ChartSeries {
  /** Already translated, or a record's own name. The base names no series. */
  name: string;
  data: readonly number[];
}

export interface ChartTable {
  /** Column headings: the series column's own, then the categories. */
  head: string[];
  /** One row per series: its name, then a formatted value per category. */
  rows: { name: string; values: string[] }[];
}

/**
 * A chart's numbers as a table.
 *
 * Formatting is injected rather than done here, because `format.ts` owns every
 * number a person reads and a chart writing its own would be the second place
 * in the panel deciding what a figure looks like — which is how one screen ends
 * up with Persian digits on the axis and Latin ones in the tooltip.
 *
 * `seriesHeading` names the corner cell, the column the series names sit in.
 * It was a blank, and an empty `<th>` is a header that heads nothing — axe's
 * `empty-table-header`, once `best-practice` was switched on, on every chart.
 * Required rather than defaulted, because a default here would be English or
 * empty, and this module names no words.
 */
export function chartTable(
  series: readonly ChartSeries[],
  categories: readonly string[],
  format: (value: number) => string,
  seriesHeading: string,
): ChartTable {
  return {
    head: [seriesHeading, ...categories],
    rows: series.map((entry) => ({
      name: entry.name,
      // Padded to the category count: a series shorter than the axis has gaps,
      // and a table that silently dropped them would disagree with the plot.
      values: categories.map((_, index) =>
        entry.data[index] === undefined ? "" : format(entry.data[index]),
      ),
    })),
  };
}
