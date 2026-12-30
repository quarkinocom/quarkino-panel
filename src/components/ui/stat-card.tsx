"use client";

import { useLocale, useTranslations } from "next-intl";
import * as React from "react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { NumberValue } from "@/components/ui/number-value";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusChip, statusChipVariants, type StatusTone } from "@/components/ui/status-chip";
import { cn } from "@/lib/cn";
import { formatNumber, minorUnitsToMajor, scriptDirection } from "@/lib/format";

const figureSize = { base: "text-title-sm", compact: "text-theme-xl" } as const;

export interface StatFigureProps extends Omit<React.ComponentPropsWithoutRef<"div">, "children"> {
  /**
   * The figure. **Money is in the currency's smallest unit** — `totalCents`,
   * `amountMinor` — because that is what both backends send. Rendered
   * literally it is wrong by two orders of magnitude, and wrong *plausibly*:
   * 123,456 is a number somebody will act on. `null` is no figure at all,
   * which is not the same as zero and does not look like it.
   */
  value: number | null;
  /** ISO 4217. Makes `value` minor units of it. */
  currency?: string;
  /** The value is a fraction, drawn as a percentage. */
  percent?: boolean;
  /**
   * The change, in the same unit as `value` — an absolute number, never a
   * percentage the contract did not promise.
   */
  delta?: number;
  /**
   * What the delta counts, in the server's words. `"new"` makes it a count of
   * new things rather than a comparison, so it is drawn signed and without an
   * arrow.
   */
  deltaLabel?: string;
  /**
   * The delta counts new things rather than comparing with a period: drawn
   * signed and without an arrow. Defaults to a `deltaLabel` of `"new"`, which
   * is how the server says it; a caller that translates the label says it here.
   */
  deltaIsCount?: boolean;
  /**
   * The change as a fraction of the last period's figure (`0.124` is +12.4%),
   * **as the server sends it**. Drawn as a signed chip in place of `delta`,
   * beside `deltaLabel`. Never worked out here from `delta` and `value`: a
   * share of a period this panel did not see is a figure it would be making up.
   */
  deltaPercent?: number;
  /**
   * The chip's colour. Up is not good, so this is the caller's to say from
   * what the server says is good: it defaults to `neutral`, and only an
   * answer that says which way is good should make it anything else.
   */
  deltaTone?: StatusTone;
  /** A line under the figure, in the server's words. */
  caption?: string;
  /**
   * A second figure after the first, drawn `value / second`: two counts read
   * together, like two halves of one total. `null` is a dash, as `value` is.
   */
  second?: number | null;
  /** Which way the label that names the two is read, so the first of them is under its own name. */
  pairDir?: "ltr" | "rtl";
  /** A word under the figure as a chip: what it means, or why it wants a look. */
  chip?: { label: string; tone: StatusTone };
  /**
   * A figure that is not a number — a time, a name — drawn instead of `value`,
   * which is then only what the row sizes itself by.
   */
  figure?: React.ReactNode;
  /**
   * The figure's type size. `compact` is for a row whose longest figure would
   * not fit at the base size; `StatRow` picks one for the whole row, so no card
   * is set in a different size from its neighbour.
   */
  size?: "base" | "compact";
}

/**
 * A figure, its caption and the comparison beside it — the body of a stat,
 * without the card.
 *
 * It was `DashboardGrid`'s private `StatWidget`, so a detail screen or a
 * settings page that wanted one figure in a box could not have one. The grid
 * renders through this now, inside its own widget chrome; `StatCard` is the
 * same body in a `Card`.
 *
 * Every rule here is a way to be **confidently wrong** — the figure renders,
 * nothing errors, and the operator reads something untrue. **The delta is
 * neutral**: up is not good. A rise in refunds, churn or latency is the
 * opposite, and nothing here knows which metric it is holding, so the
 * direction is a glyph and the colour stays the same. If a fork wants the
 * colour, its server has to send which way is good.
 */
export const StatFigure = React.forwardRef<HTMLDivElement, StatFigureProps>(function StatFigure(
  {
    value,
    currency,
    percent = false,
    delta,
    deltaLabel,
    deltaIsCount,
    deltaPercent,
    deltaTone = "neutral",
    caption,
    second,
    pairDir = "ltr",
    chip,
    figure,
    size = "base",
    className,
    ...props
  },
  ref,
) {
  const t = useTranslations("stat");
  const locale = useLocale();
  const major = (amount: number) =>
    currency ? minorUnitsToMajor(amount, { locale, currency }) : amount;
  const shown = value === null ? null : major(value);
  // The change is in the value's unit, so money is minor units here too. The
  // grid's own copy converted the value and not the change, and drew a change
  // of 12,000 cents as $12K — a hundred times the $120 it was.
  const change = delta === undefined ? undefined : major(delta);
  const isCount = deltaIsCount ?? deltaLabel === "new";

  return (
    // A container, not a breakpoint. The same tile is narrow on a wide screen
    // and wide on a narrow one: the viewport does not know how much room this
    // has, and the box does.
    <div ref={ref} {...props} className={cn("@container flex flex-col gap-1", className)}>
      <div className="flex flex-col items-start gap-x-2 gap-y-1 @2xs:flex-row @2xs:items-baseline">
        {/* Tabular figures and no count-up: `analytics` bans the animation, and
            a number that spends 800ms arriving is a number nobody can read for
            800ms — the one thing on the card the operator came for. */}
        {figure !== undefined ? (
          <span className={cn(figureSize[size], "text-foreground font-semibold")}>{figure}</span>
        ) : second !== undefined ? (
          <span dir={pairDir} className={cn(figureSize[size], "text-foreground font-semibold")}>
            {[value, second].map((one, index) => (
              <React.Fragment key={index}>
                {index > 0 && <span className="text-foreground-subtle"> / </span>}
                {one === null ? (
                  <>
                    <span aria-hidden="true">—</span>
                    <span className="sr-only">{t("no-value")}</span>
                  </>
                ) : (
                  <bdi>
                    <NumberValue value={one} className="tabular-nums" />
                  </bdi>
                )}
              </React.Fragment>
            ))}
          </span>
        ) : shown === null ? (
          <span className={cn(figureSize[size], "text-foreground-subtle font-semibold")}>
            {/* A dash that says so: an empty figure read aloud as "—" is
                nothing at all. */}
            <span aria-hidden="true">—</span>
            <span className="sr-only">{t("no-value")}</span>
          </span>
        ) : (
          <NumberValue
            value={shown}
            currency={currency}
            percent={percent}
            className={cn(figureSize[size], "text-foreground font-semibold tabular-nums")}
          />
        )}
        {deltaPercent !== undefined && shown !== null && (
          <span className="text-theme-xs text-foreground-muted flex items-center gap-1.5">
            {/* The chip's colours without its glyph: a tick beside a rise
                would say the rise is good, which is the tone's to say. */}
            <span className={cn(statusChipVariants({ tone: deltaTone }), "tabular-nums")}>
              <bdi dir="ltr">
                {formatNumber(deltaPercent, {
                  locale,
                  style: "percent",
                  signDisplay: "exceptZero",
                  maximumFractionDigits: 1,
                })}
              </bdi>
            </span>
            <span dir="auto">{deltaLabel ?? t("delta-unlabelled")}</span>
          </span>
        )}
        {deltaPercent === undefined && change !== undefined && shown !== null && (
          <span className="text-theme-xs text-foreground-muted tabular-nums">
            {isCount ? null : (
              <span aria-hidden="true">{change > 0 ? "↑" : change < 0 ? "↓" : ""}</span>
            )}{" "}
            <NumberValue
              value={isCount ? change : Math.abs(change)}
              currency={currency}
              className="tabular-nums"
            />{" "}
            {/* The server's word, so it takes its own direction. */}
            <span dir="auto">{deltaLabel ?? t("delta-unlabelled")}</span>
          </span>
        )}
      </div>
      {caption && (
        <p dir="auto" className="text-theme-xs text-foreground-subtle">
          {caption}
        </p>
      )}
      {chip && (
        <span>
          <StatusChip tone={chip.tone} wrap>
            {chip.label}
          </StatusChip>
        </span>
      )}
    </div>
  );
});

export interface StatCardProps extends StatFigureProps {
  /** What the figure is. Already translated, or the server's own. */
  label: string;
  /** The first load: the card's shape, with no figure yet. */
  loading?: boolean;
}

/**
 * One figure in a card, for a screen that wants a number and not a dashboard.
 *
 * Not a dashboard: a grid of these is `DashboardGrid`, which owns the layout,
 * the sizes, the per-widget failures and the refresh. This is one card on a
 * detail page or beside a form.
 */
export const StatCard = React.forwardRef<HTMLDivElement, StatCardProps>(function StatCard(
  { label, loading = false, className, ...figure },
  ref,
) {
  return (
    // The boards' compact card: the label over the figure, close together.
    <Card ref={ref} className={cn("gap-1 py-3", className)} aria-busy={loading || undefined}>
      <CardHeader>
        <CardTitle className="text-theme-xs text-foreground-muted font-medium">{label}</CardTitle>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="flex flex-col gap-2">
            <Skeleton className="h-8 w-28" />
            <Skeleton className="h-3 w-40" />
          </div>
        ) : (
          <StatFigure pairDir={scriptDirection(label) === "rtl" ? "rtl" : "ltr"} {...figure} />
        )}
      </CardContent>
    </Card>
  );
});
