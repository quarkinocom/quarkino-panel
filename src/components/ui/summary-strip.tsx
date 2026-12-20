"use client";

import { useLocale, useTranslations } from "next-intl";
import * as React from "react";

import { NumberValue } from "@/components/ui/number-value";
import { Section, type SectionStatus } from "@/components/ui/section";
import { Skeleton } from "@/components/ui/skeleton";
import {
  shareFraction,
  stripHasFailures,
  summaryReading,
  isTimeUnit,
  type SummaryFigure,
  type SummaryTone,
} from "@/components/ui/summary-figure";
import { cn } from "@/lib/cn";
import { formatBytes, formatNumber, formatPercent } from "@/lib/format";

/**
 * Whether the figures describe the list as the operator has narrowed it, or
 * every record regardless.
 *
 * **Required, with no default**, and that is the finding rather than a
 * preference. Measured across both specs: Quarkino's only list-level aggregate
 * (`totals` on `/admin/reports/{sales,tax}`) arrives *with the page* and the
 * endpoint takes the same `from`/`to`/`granularity` as the rows, so it cannot
 * help following the query. A summary endpoint may take **zero** query
 * parameters, so it cannot follow it at all. A default would therefore be
 * wrong for one kind of backend, silently, on every screen.
 */
export type SummaryScope = "query" | "all";

const TONE_FILL: Record<SummaryTone, string> = {
  neutral: "bg-foreground-subtle",
  info: "bg-info",
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger",
};

/**
 * The unfilled part of the rail, as a tint of its own tone rather than
 * `bg-surface-sunken` — `Progress` measured that one and the reason survives
 * here unchanged: in the dark theme `--color-surface-sunken` and
 * `--color-background` are the same value, so a sunken rail on a dark page is
 * not a faint rail, it is no rail, and a share of nothing loses the half of
 * the bar that says how much is left.
 */
const TONE_TRACK: Record<SummaryTone, string> = {
  neutral: "bg-foreground-subtle/20",
  info: "bg-info/20",
  success: "bg-success/20",
  warning: "bg-warning/20",
  danger: "bg-danger/20",
};

export interface SummaryStripProps extends Omit<
  React.ComponentPropsWithoutRef<"section">,
  "children"
> {
  /**
   * Already resolved by the server. `analytics`: **the panel reports, it does
   * not compute** — no figure here is summed from the rows on screen, which
   * would be a figure about the page rather than about the list and would
   * change when the operator turned to page two.
   */
  figures: readonly SummaryFigure[];
  /** Whether these figures follow the list's query. See `SummaryScope`. */
  scope: SummaryScope;
  /** Names the region for anyone who reaches it by landmark. Already translated. */
  label: string;
  /**
   * The request's own state. `partial` is **not** passed — it is derived from
   * the figures, because the caller has already said which ones failed and
   * asking twice is how two answers drift apart.
   */
  status?: Exclude<SectionStatus, "partial">;
  errorMessage?: React.ReactNode;
  requestId?: string;
  /**
   * Re-resolves **the whole strip**, never one figure. Measured: Quarkino has
   * `GET /admin/dashboard/widgets/{key}` and that is why `DashboardGrid` can
   * refresh one tile; neither backend has anything equivalent for a list
   * summary, so a per-figure retry would be a control with nothing behind it.
   */
  onRetry?: () => void;
  /**
   * Empty is not zero, and `Section` will not invent this one. A strip is
   * empty when the query matched nothing at all — so the node that belongs
   * here is the one that clears the filters.
   */
  empty?: React.ReactNode;
}

/**
 * The band of figures above a list.
 *
 * It is **not** a dashboard: `DashboardGrid` is reorderable, resizable, reads a
 * capability-filtered catalogue and persists a layout, because
 * `PUT /admin/dashboard/layout` exists for it. A summary strip is fixed,
 * unconfigurable and belongs to one list, and giving it arrangement controls
 * would offer an operator an arrangement no endpoint can keep.
 *
 * Nor are the cards links. Clicking a figure to narrow the list is a real
 * pattern and it belongs to whatever owns the query — `FilterBar`,
 * `useListQueryUrl` and `SavedViews` already do — and a fourth writer of the
 * same query is how those three drift apart.
 */
export function SummaryStrip({
  figures,
  scope,
  label,
  status = "ready",
  errorMessage,
  requestId,
  onRetry,
  empty,
  className,
  ...props
}: SummaryStripProps) {
  const t = useTranslations("summary");

  /**
   * A list whose backend has no aggregates gets no strip at all.
   *
   * Not an empty state: `empty` is the query having matched nothing, which is
   * a fact about the operator's filters. This is the *product* having nothing
   * to summarise — measured, and it is the common case, since list-level
   * aggregates are rare. So a
   * fork can render this unconditionally beside every list and get a strip
   * only where the server sent one. The same rule the notification bell
   * follows: absent rather than empty.
   */
  if (figures.length === 0 && status === "ready") return null;

  const cards = (
    <>
      <p className="text-theme-xs text-foreground-subtle mb-3">
        {scope === "query" ? t("scope-query") : t("scope-all")}
      </p>
      <ul className="summary-strip">
        {figures.map((figure) => (
          <FigureCard key={figure.key} figure={figure} />
        ))}
      </ul>
    </>
  );

  return (
    <Section
      aria-label={label}
      {...props}
      // `partial` is a reading of the payload, not a second opinion about it.
      status={status === "ready" && stripHasFailures(figures) ? "partial" : status}
      skeleton={<StripSkeleton count={Math.max(figures.length, 3)} />}
      errorMessage={errorMessage}
      requestId={requestId}
      onRetry={onRetry}
      empty={empty}
      partial={
        <>
          {cards}
          {/* The strip says out loud that it is showing less than it was asked
              for. Without this line a card reading "—" is indistinguishable
              from a figure the server genuinely has no value for. */}
          <p className="text-theme-xs text-foreground-muted mt-3">{t("partial")}</p>
        </>
      }
      className={cn("w-full", className)}
    >
      {cards}
    </Section>
  );
}

function FigureCard({ figure }: { figure: SummaryFigure }) {
  const t = useTranslations("summary");
  const id = React.useId();

  const reading = summaryReading(figure);
  const tone: SummaryTone = figure.tone ?? "neutral";
  const fraction = reading === "value" ? shareFraction(figure.value, figure.share) : null;

  return (
    // `@container` on the item, because what decides the card's shape is how
    // wide *it* ended up — and in an `auto-fit` grid that is a function of how
    // many figures there are as much as of the viewport. Measured: a strip of
    // two on a 1100px page gives each card 527px, and a strip of seven on a
    // phone gives each one the full width. Both are cards with far more room
    // than they need, and the viewport cannot tell them apart from the
    // 204px card the same page gives a strip of seven.
    <li className="@container">
      <div className="border-border bg-surface rounded-surface flex h-full flex-col gap-2 border p-4">
        {/* A card wide enough to put its label and its figure on one line does
            so. That is the whole reshape, and it earns its keep twice: it
            stops a strip of two reading as two mostly-empty boxes on a wide
            page, and it takes a strip of seven on a phone from 834px of
            scrolling before the table down to about half that. */}
        <div className="flex flex-col gap-1 @xs:flex-row @xs:items-baseline @xs:justify-between @xs:gap-3">
          <span className="flex min-w-0 items-center gap-2">
            {figure.icon && (
              <span aria-hidden="true" className="text-foreground-subtle shrink-0">
                {figure.icon}
              </span>
            )}
            {/* `min-w-0` and `break-words` together: a Persian label is
                routinely longer than its English source and a single unbroken
                word wider than the card would otherwise paint over its
                neighbour with nothing clipping it. */}
            <span
              id={`${id}-label`}
              className="text-theme-sm text-foreground-muted min-w-0 break-words"
            >
              {figure.label}
            </span>
          </span>

          {/* 20px rather than the dashboard stat's 30px, and the reason is the
              floor the grid keeps: a card is 192px at its narrowest, and a
              compacted Persian money figure is wider than that at 30px.
              `shrink-0` beside it for the reason `Progress` records — the
              label wins every fight for width and the reading loses none. */}
          <p className="text-theme-xl text-foreground font-semibold tabular-nums @xs:shrink-0">
            <Reading figure={figure} reading={reading} />
          </p>
        </div>

        {figure.share && fraction !== null && (
          <div className="flex flex-col gap-1">
            <div
              role="meter"
              aria-labelledby={`${id}-label`}
              aria-valuenow={figure.value ?? undefined}
              aria-valuemin={0}
              aria-valuemax={figure.share.of}
              // `aria-valuenow` is announced as a bare digit, and "twelve
              // thousand" is not "twelve thousand of ninety-eight thousand".
              aria-valuetext={t("share-of", {
                value: figure.value ?? 0,
                of: figure.share.of,
                label: figure.share.label,
              })}
              className={cn("h-1.5 w-full overflow-hidden rounded-full", TONE_TRACK[tone])}
            >
              <div
                aria-hidden="true"
                className={cn("h-full rounded-full", TONE_FILL[tone])}
                style={{ inlineSize: `${fraction * 100}%` }}
              />
            </div>
            {/* The denominator, in words. `dataviz` does not allow a bar with
                nothing stated behind it, and the supplied example's four cards
                each carried exactly that. */}
            <p className="text-theme-xs text-foreground-subtle break-words">
              {t("share-caption", { of: figure.share.of, label: figure.share.label })}
            </p>
          </div>
        )}

        {figure.caption && (
          <p className="text-theme-xs text-foreground-subtle mt-auto break-words">
            {figure.caption}
          </p>
        )}
      </div>
    </li>
  );
}

/**
 * The figure itself, in whichever of the three readings it is in.
 *
 * The em dash is never on its own: `AuditTimeline` had to make this same
 * distinction once already with `valuesRecorded: false`, and "there is no
 * value" and "we could not fetch the value" are different claims that a bare
 * dash makes look identical.
 */
function Reading({
  figure,
  reading,
}: {
  figure: SummaryFigure;
  reading: ReturnType<typeof summaryReading>;
}) {
  const t = useTranslations("summary");
  const locale = useLocale();

  if (reading !== "value") {
    return (
      <>
        <span aria-hidden="true">{t("no-value")}</span>
        <span className="sr-only">
          {reading === "failed" ? t("figure-failed") : t("figure-unavailable")}
        </span>
      </>
    );
  }

  const value = figure.value as number;

  if (figure.unit === "bytes" && !figure.currency) {
    return <>{formatBytes(value, { locale })}</>;
  }

  if (isTimeUnit(figure.unit) && !figure.currency) {
    // The unit is the server's choice, not arithmetic done here: turning
    // 1,209,600 seconds into "14 days" is a decision about the reading, and
    // `analytics` gives those to the backend.
    return (
      <>
        {formatNumber(value, {
          locale,
          style: "unit",
          unit: figure.unit,
          unitDisplay: "short",
          maximumFractionDigits: 1,
        })}
      </>
    );
  }

  if (figure.unit === "percent" && !figure.currency) {
    // `formatPercent` rather than `NumberValue percent`, which is the one case
    // where that component adds nothing: it does not shorten a percentage, so
    // all it contributes is two decimal places — and `۴۲٫۰۰٪` in a card
    // somebody is scanning is noise. Whole percent, the reading `Gauge`
    // already settled on.
    return <>{formatPercent(value, { locale })}</>;
  }

  return <NumberValue value={value} currency={figure.currency} />;
}

/**
 * Shaped like the cards that are coming rather than a spinner in a rectangle,
 * the rule `DashboardGrid` already follows: the strip holds its height so the
 * table below it does not jump when the figures land.
 */
function StripSkeleton({ count }: { count: number }) {
  return (
    <ul className="summary-strip" aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <li key={index}>
          <div className="border-border bg-surface rounded-surface flex flex-col gap-3 border p-4">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-7 w-20" />
          </div>
        </li>
      ))}
    </ul>
  );
}
