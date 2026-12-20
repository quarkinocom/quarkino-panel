/**
 * What a summary figure *says*, decided away from anything that draws it.
 *
 * Two things about a strip of figures are silently wrong when they are wrong,
 * and neither is visible in jsdom or in a screenshot:
 *
 * - **A reading of zero is not an absence.** `ux` and `analytics` both make
 *   this the same point and `DashboardGrid` already had to make it once per
 *   widget kind: "0 overdue" is a working system reporting, and rendering it
 *   the way a figure the server never resolved is rendered turns a good answer
 *   into a broken-looking card. There are three readings here, not two.
 * - **A share is a fraction of a stated whole**, and the whole can be zero,
 *   absent or smaller than the part. Every one of those produces a bar that
 *   draws *something* rather than throwing, so the failure is a wrong width
 *   nobody notices — which is exactly the shape `progress-value.ts` was split
 *   out for.
 *
 * So both live here, as functions a `.test.ts` can import without a DOM.
 */
import type * as React from "react";

/** How a figure reads, once the server's payload has been looked at. */
export type SummaryReading = "value" | "unavailable" | "failed";

/**
 * The units the base can read a figure in.
 *
 * Money is not on this list because it needs an ISO code beside it, so it
 * travels as `currency` on the figure — the same split `NumberValue` already
 * makes. Everything here is either a plain count, a ratio, a byte size, or a
 * span of time in a unit **the server chose**: the panel does not turn 1.2
 * million seconds into "14 days", because picking the unit is a decision about
 * the reading and `analytics` gives those to the backend.
 */
export type SummaryUnit =
  "count" | "percent" | "bytes" | "second" | "minute" | "hour" | "day" | "week" | "month" | "year";

/** The units above that `Intl` draws as a unit-suffixed number. */
const TIME_UNITS = new Set(["second", "minute", "hour", "day", "week", "month", "year"]);

export function isTimeUnit(unit: SummaryUnit | undefined): boolean {
  return unit !== undefined && TIME_UNITS.has(unit);
}

/**
 * A denominator, and what it is a denominator *of*.
 *
 * The pair is the whole point: `dataviz` does not allow a bar with nothing
 * behind it, and the supplied example's four cards each carried one. Making
 * the label part of the same object is what stops a caller passing a bare
 * fraction — there is no shape here that draws a bar without saying what it is
 * a share of.
 */
export interface SummaryShare {
  /** The whole, in the same unit as the figure's own value. */
  of: number;
  /** Already translated. Names the whole, so the bar means something. */
  label: string;
}

export interface SummaryFigure {
  /** Stable across re-resolutions. Used as the React key, never shown. */
  key: string;
  /** Already translated. What the figure is. */
  label: string;
  /**
   * The reading the server resolved. **`null` is not zero** — it is a figure
   * that was not resolved at all, and it renders as a stated absence rather
   * than as a number nobody measured.
   */
  value: number | null;
  /** An ISO currency code. Present means the figure is money, and wins over `unit`. */
  currency?: string;
  /** How to read the number. Defaults to a plain count. */
  unit?: SummaryUnit;
  /** The denominator and its name. Without it the card has no bar at all. */
  share?: SummaryShare;
  /**
   * Meaning, not position — the rule `Gauge` and `Progress` both already
   * record. An overdue total is `danger` wherever it sits in the strip.
   */
  tone?: SummaryTone;
  /**
   * **This figure alone failed to resolve.** It arrives inside a response that
   * otherwise worked, the same way `DashboardWidget.error` does, which is what
   * makes a strip degrade one card instead of going dark.
   */
  error?: boolean;
  /**
   * A second line, already worded by whoever fetched it — the window a figure
   * covers, the comparison the server sent, the caveat it carries.
   *
   * Deliberately a sentence rather than a structured delta: whether a rise is
   * good or bad is product knowledge, and a base component that guessed would
   * paint a rising overdue total green.
   */
  caption?: string;
  /** A glyph. Decoration, and marked `aria-hidden` by the card that draws it. */
  icon?: React.ReactNode;
}

/** The tones a figure may carry, kept to the status vocabulary the panel already speaks. */
export type SummaryTone = "neutral" | "info" | "success" | "warning" | "danger";

/**
 * Which of the three readings a figure is in.
 *
 * `error` wins over everything: a figure whose resolver failed has no value to
 * be zero. The same precedence `widgetState` uses, for the same reason.
 */
export function summaryReading(figure: SummaryFigure): SummaryReading {
  if (figure.error) return "failed";
  if (figure.value === null || figure.value === undefined || !Number.isFinite(figure.value)) {
    return "unavailable";
  }
  return "value";
}

/**
 * Whether the strip as a whole is showing less than it was asked for.
 *
 * `partial` in `component-standards`' five states is *"per-record results, not
 * one aggregate verdict"*, and a strip is exactly that shape: the request
 * succeeded and some of what it carried did not resolve. Derived rather than
 * passed, because the caller already said it per figure and asking twice is
 * how the two answers drift apart.
 */
export function stripHasFailures(figures: readonly SummaryFigure[]): boolean {
  return figures.some((figure) => summaryReading(figure) === "failed");
}

/**
 * A share as a fraction between 0 and 1, or `null` where there is no share to
 * draw.
 *
 * Every guard here is a bar that would otherwise draw a plausible width:
 *
 * - a denominator of zero or less is not a whole — `0 / 0` is `NaN` and
 *   `inlineSize: NaN%` is an invalid declaration the browser drops silently,
 *   leaving a full-width rail that reads as 100 %;
 * - a part larger than its whole clamps to full rather than overflowing the
 *   rail, because a bar wider than its track is a layout bug wearing a
 *   measurement's clothes;
 * - a negative part clamps to empty. A refund total *can* be negative and the
 *   figure should still say so; the bar cannot draw it, so it draws nothing.
 */
export function shareFraction(
  value: number | null,
  share: SummaryShare | undefined,
): number | null {
  if (!share || value === null || value === undefined) return null;
  if (!Number.isFinite(value) || !Number.isFinite(share.of) || share.of <= 0) return null;
  return Math.min(Math.max(value / share.of, 0), 1);
}
