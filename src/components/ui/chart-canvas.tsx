"use client";

import dynamic from "next/dynamic";
import { useLocale, useTranslations } from "next-intl";
import * as React from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useThemeVersion } from "@/hooks/useThemeVersion";
import {
  formatCompactCurrency,
  formatCompactNumber,
  formatCurrency,
  formatNumber,
} from "@/lib/format";
import { cn } from "@/lib/cn";
import {
  BAR_CORNER,
  CHROME_TOKENS,
  assertSeriesLimit,
  resolveToken,
  seriesColours,
  type SeriesTone,
} from "@/lib/charts/palette";
import { chartTable, type ChartSeries } from "@/lib/charts/summary";
import { chartTextPx, readableChartText } from "@/lib/charts/text";

/**
 * ApexCharts, loaded on demand and never on a route without a chart.
 *
 * It is the largest single client chunk in the repo — **149 KB gzipped**
 * against 74 KB for the next largest — so `performance-budget` requires this
 * and the check that matters is that a chart-free route carries no chart code.
 *
 * `ssr: false` because it draws to a canvas: there is nothing for a server to
 * render, and a shell that hydrates into different markup is a mismatch for no
 * benefit.
 */
const ApexChart = dynamic(() => import("react-apexcharts"), {
  ssr: false,
  loading: () => <ChartSkeleton />,
});

export type ChartKind = "line" | "area" | "bar" | "sparkline";

export interface ChartCanvasProps extends Omit<React.ComponentPropsWithoutRef<"figure">, "title"> {
  kind: ChartKind;
  /** Already translated, or a record's own name. Names the chart for a reader. */
  title: string;
  /** The card or the line above already says it, to the eye. */
  titleHidden?: boolean;
  series: readonly (ChartSeries & { tone?: SeriesTone })[];
  /** Already formatted for the axis — months, days, labels. */
  categories: readonly string[];
  height?: number;
  /**
   * A line may start above zero when the variation is the subject — and
   * `dataviz` says to **say so on the axis**, so this carries the label with
   * it. There is no way to truncate an axis without labelling it, and bars
   * ignore it entirely: a truncated bar misrepresents the ratio, which is the
   * only thing a bar communicates.
   */
  baseline?: { min: number; label: string };
  /** A currency or unit for the tooltip and the table. */
  unit?: string;
  /**
   * One category drawn distinctly — *today*, *this week*, the one a weekly
   * chart is opened to see. A guide through it, carrying `label` as
   * text, so the emphasis is never colour alone; and the hidden table names
   * the same column. Ignored on a sparkline, which has no axis to mark.
   */
  highlight?: { index: number; label: string };
  /** Nothing to draw. Chart-shaped, not a spinner in a rectangle. */
  empty?: boolean;
  loading?: boolean;
}

/**
 * One chart, drawn from the token layer.
 *
 * Everything visible comes from a token resolved at runtime, and re-resolved
 * when the theme changes — a chart that is correct until somebody toggles dark
 * mode is a chart that is wrong, and that is the whole of AC 5 rather than two
 * configurations to check.
 *
 * The plot stays left-to-right inside a right-to-left panel. `a11y-rtl` lists
 * chart axes with a real numeric direction among the things that are not
 * mirrored, beside media controls and code blocks — while every word and every
 * number a person reads still comes from the translation layer and
 * `format.ts`.
 */
export function ChartCanvas({
  kind,
  title,
  titleHidden = false,
  series,
  categories,
  height = 240,
  baseline,
  unit,
  highlight,
  empty,
  loading,
  className,
  ...props
}: ChartCanvasProps) {
  const t = useTranslations("charts");
  const locale = useLocale();

  assertSeriesLimit(series.length, title);

  /**
   * The two things outside React that the chart has to follow.
   *
   * ApexCharts wants colour strings, so the tokens are resolved rather than
   * referenced — and a colour resolved once is wrong the moment somebody
   * switches to dark. `useThemeVersion` changes when the class on `<html>`
   * does, which is what re-resolves them. That is the whole of "the chart
   * re-themes", rather than two configurations to check.
   *
   * **The theme is read from here and never from `document`**, and that is a
   * rule this file broke once already. A
   * `document.documentElement.classList.contains("dark")` in the memo below
   * threw on every server render — `"use client"` means *also* rendered on the
   * server, not instead of — so `/catalog/ChartCanvas` was a 500 in dev and an
   * error boundary in production. Everything else here knows that:
   * `resolveToken` returns `""` with no `window`, and `useThemeVersion` has a
   * server snapshot. Reading the class list from this value also makes the
   * memo's dependency real rather than incidental; it used to re-run on a
   * theme change and re-read the DOM by luck.
   *
   * Nothing in the memo needs the light/dark answer *itself* any more — the
   * tooltip was the last reader and `globals.css` paints it from tokens in both
   * themes now — so the only reference left is in the dependency array,
   * over an `exhaustive-deps` suppression that says why. What is still true is
   * that a token resolved under one theme is wrong under the other, and that
   * is the whole job this value has left.
   */
  const themeVersion = useThemeVersion();
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");

  const format = React.useCallback(
    (value: number) =>
      unit ? formatCurrency(value, { locale, currency: unit }) : formatNumber(value, { locale }),
    [locale, unit],
  );

  /**
   * The value axis, compact. `۱۲٬۰۰۰٬۰۰۰` on every gridline crowds
   * the axis and says nothing a reader scanning it needs; `۱۲ میلیون` says the
   * same at a glance. The exact figure stays where a figure is read — the
   * tooltip and the hidden table both keep `format`.
   */
  const axisFormat = React.useCallback(
    (value: number) =>
      unit
        ? formatCompactCurrency(value, { locale, currency: unit })
        : formatCompactNumber(value, { locale }),
    [locale, unit],
  );

  // Kept by value, so a caller writing `highlight={{ … }}` inline does not
  // rebuild the chart's options on every render.
  const markIndex = highlight?.index;
  const markLabel = highlight?.label;
  const marked = React.useMemo(
    () =>
      markIndex !== undefined &&
      markLabel !== undefined &&
      kind !== "sparkline" &&
      Number.isInteger(markIndex) &&
      markIndex >= 0 &&
      markIndex < categories.length
        ? { index: markIndex, label: markLabel }
        : undefined,
    [markIndex, markLabel, kind, categories.length],
  );

  const options = React.useMemo(() => {
    const chrome = {
      grid: resolveToken(CHROME_TOKENS.grid),
      axis: resolveToken(CHROME_TOKENS.axis),
      text: resolveToken(CHROME_TOKENS.text),
      surface: resolveToken(CHROME_TOKENS.surface),
      highlight: resolveToken(CHROME_TOKENS.highlight),
    };
    const sparkline = kind === "sparkline";

    // Every label sized against the reader's root font size, so a reader who
    // asked for larger text gets larger axis labels too.
    return readableChartText({
      chart: {
        type: sparkline ? "line" : kind,
        toolbar: { show: false },
        // Entry animation is decoration, and `dataviz` says reduced motion
        // turns it off. Nothing else about the chart changes.
        animations: { enabled: !reducedMotion },
        sparkline: { enabled: sparkline },
        fontFamily: "inherit",
        background: "transparent",
      },
      colors: seriesColours(series.map((entry) => entry.tone)),
      dataLabels: { enabled: false },
      // The bar's own shape, which this primitive had never stated. It knew a
      // bar needs no stroke and needs a zero baseline, and said nothing about
      // the cap — so the catalogued chart a fork inherits drew square bars
      // while the two demo charts, which a fork deletes, each wrote a 5 of
      // their own. `BAR_CORNER` carries the number and the argument for it.
      ...(kind === "bar"
        ? { plotOptions: { bar: { borderRadius: BAR_CORNER, borderRadiusApplication: "end" } } }
        : {}),
      stroke: { curve: "smooth", width: kind === "bar" ? 0 : 2 },
      // Faint and horizontal only, per the skill. A sparkline gets none.
      grid: sparkline
        ? { show: false }
        : { borderColor: chrome.grid, strokeDashArray: 0, xaxis: { lines: { show: false } } },
      xaxis: {
        categories: [...categories],
        labels: { show: !sparkline, style: { colors: chrome.axis } },
        axisBorder: { show: false },
        axisTicks: { show: false },
        tooltip: { enabled: false },
      },
      yaxis: {
        show: !sparkline,
        // **Bars start at zero. Always.** The ratio is the only thing a bar
        // communicates, and a truncated axis misrepresents it. `baseline` is
        // ignored here on purpose rather than honoured for bars.
        min: kind === "bar" ? 0 : baseline?.min,
        labels: {
          style: { colors: chrome.axis },
          formatter: axisFormat,
        },
        // Spread, never `title: undefined`. Apex merges an explicit undefined
        // over its own default object and then writes `.text` onto it, which
        // throws before the first frame — a green build, and a blank rectangle
        // on screen. Found by opening the page, which is the only place it was
        // visible.
        ...(baseline && kind !== "bar"
          ? { title: { text: baseline.label, style: { color: chrome.text } } }
          : {}),
      },
      legend: { show: series.length > 1, labels: { colors: chrome.text } },
      // The emphasised category: a dashed guide through it and its label as
      // text on the guide. Apex matches a category axis by label, which is
      // why the category string is handed over rather than the index.
      ...(marked
        ? {
            annotations: {
              xaxis: [
                {
                  x: categories[marked.index],
                  borderColor: chrome.highlight,
                  strokeDashArray: 4,
                  label: {
                    text: marked.label,
                    orientation: "horizontal",
                    position: "top",
                    borderColor: chrome.highlight,
                    style: {
                      color: chrome.surface,
                      background: chrome.highlight,
                      // Apex's own annotation size, raised to the panel's
                      // floor and against the reader's root like every other
                      // label here. The array is out of
                      // `readableChartText`'s reach.
                      fontSize: `${chartTextPx(11)}px`,
                    },
                  },
                },
              ],
            },
          }
        : {}),
      tooltip: {
        // **No `theme` here, deliberately.** Apex ships two tooltip themes and
        // this asked for the dark one whenever the panel was dark, which reads
        // like the right answer and was the defect: Apex expresses the
        // choice by swapping `apexcharts-theme-light` for
        // `apexcharts-theme-dark` on the tooltip, and the panel's override in
        // `globals.css` was written against the light class. Switching themes
        // therefore switched the override *off*, and what an operator saw in
        // the dark panel was ApexCharts' own `rgba(30, 30, 30, .8)` rather than
        // anything this repo chose.
        //
        // The tooltip is painted from `--color-surface` and `--color-border` in
        // both themes now, by rules that name no theme class at all, so asking
        // Apex for one would decide nothing — and a knob that decides nothing
        // is the next person's wrong turn.
        y: { formatter: (value: number) => format(value) },
      },
      // No dot per point — at seven points they are decoration and at seventy
      // they are noise. The hover dot is what says which point is being read.
      markers: { size: 0, hover: { size: 4 } },
    } as unknown as Record<string, unknown>);
    // `themeVersion` is a dependency without being a value. `resolveToken`
    // reads CSS custom properties off the document, which is state the linter
    // cannot see, and this string is the signal that those properties now mean
    // something different. Dropping it because nothing in the body names it is
    // how a chart keeps the light palette after a switch to dark.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the paragraph above
  }, [kind, series, categories, baseline, reducedMotion, format, axisFormat, marked, themeVersion]);

  const table = React.useMemo(
    () =>
      chartTable(
        series,
        // The hidden table marks the same column the guide marks, in words.
        marked
          ? categories.map((category, index) =>
              index === marked.index
                ? t("highlighted", { category, label: marked.label })
                : category,
            )
          : categories,
        format,
        t("series"),
      ),
    [series, categories, marked, format, t],
  );

  return (
    <figure {...props} className={cn("flex flex-col gap-2", className)}>
      <figcaption className={titleHidden ? "sr-only" : "text-theme-sm text-foreground font-medium"}>
        {title}
      </figcaption>

      {loading ? (
        <ChartSkeleton height={height} />
      ) : empty ? (
        // Chart-shaped: the axis stays and the plot is missing, which reads as
        // "nothing to draw" rather than "something is broken".
        <div
          style={{ height }}
          className="border-border text-theme-xs text-foreground-subtle rounded-panel flex items-end justify-center border border-dashed p-4"
        >
          {t("empty")}
        </div>
      ) : (
        <div
          // The plot does not mirror: `a11y-rtl` lists a numeric axis beside
          // media controls and code blocks. The words around it do.
          dir="ltr"
          style={{ unicodeBidi: "isolate" }}
          aria-hidden="true"
        >
          <ApexChart
            options={options}
            series={series.map((entry) => ({ name: entry.name, data: [...entry.data] }))}
            type={kind === "sparkline" ? "line" : kind}
            height={height}
          />
        </div>
      )}

      {/* The alternative `dataviz` calls the most common finding in a real
          audit. A summary sentence would be cheaper and would not survive a
          reader asking what March was. */}
      {/* The wrapper carries `sr-only`, not the table. A table refuses a width
          below its own min-content — the 1px box the utility asks for is not a
          size a table will take — so `sr-only` on the table itself left a
          full-width, absolutely-positioned element sitting past the edge of a
          narrow viewport, and the page scrolled sideways by it. On a
          `div` the utility does what it says, and the table is clipped inside
          it while still being read out. */}
      {!loading && !empty && (
        <div className="sr-only">
          <table>
            <caption>{title}</caption>
            <thead>
              <tr>
                {table.head.map((heading, index) => (
                  <th key={index} scope="col">
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.rows.map((row) => (
                <tr key={row.name}>
                  <th scope="row">{row.name}</th>
                  {row.values.map((value, index) => (
                    <td key={index}>{value}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </figure>
  );
}

/** Chart-shaped rather than a spinner in a rectangle. */
function ChartSkeleton({ height = 240 }: { height?: number }) {
  return (
    <div style={{ height }} className="flex items-end gap-2 px-2">
      {[40, 70, 55, 85, 60, 95, 45].map((percent, index) => (
        <Skeleton
          key={index}
          className="rounded-t-control flex-1"
          style={{ height: `${percent}%` }}
        />
      ))}
    </div>
  );
}
