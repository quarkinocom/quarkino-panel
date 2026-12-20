"use client";
import * as React from "react";
import { useLocale, useTranslations } from "next-intl";

import { useAnimatedValue } from "@/hooks/useAnimatedValue";
import { cn } from "@/lib/cn";
import {
  formatCompactCurrency,
  formatCompactNumber,
  formatCurrency,
  formatInUnit,
  formatNumber,
  formatPercent,
  type DisplayUnit,
} from "@/lib/format";

export interface NumberValueProps extends Omit<React.ComponentPropsWithoutRef<"span">, "children"> {
  value: number;
  /** An ISO currency code. Renders the value as money in the reader's locale. */
  currency?: string;
  /**
   * A unit that is not an ISO currency, such as `"toman"`. The figure
   * is in the reader's digits and the unit's word follows it. The value is
   * already in this unit: converting Rial to Toman is the adapter's job,
   * because only it knows which one the backend sent.
   */
  unit?: DisplayUnit;
  /** Renders the value as a percentage; `value` is a ratio, so 0.11 is 11%. */
  percent?: boolean;
  /**
   * Shorten it — `20K`, `۲۰ هزار`. On by default above the threshold, because
   * a figure a person is scanning is one they read, not one they audit.
   */
  compact?: boolean;
  /** Below this, compaction buys nothing and is skipped. */
  compactFrom?: number;
  /** Digits after the separator in the compact form. */
  fractionDigits?: number;
  /**
   * Tween the figure when it changes — a live count, a metric that refreshes
   * under the reader.
   *
   * Off by default, and it animates a **change** rather than a mount: the
   * first value is drawn as it is. A count-up from zero shows tens of
   * thousands of figures that were never true and withholds one that was
   * already known; a transition between two real values says that it moved and
   * which way, which the static figure cannot.
   *
   * What is announced never moves. Only the visible reading is tweened — the
   * accessible name stays the exact target, because a screen reader reciting a
   * number sixty times a second is worse than one that says it once.
   */
  animateChanges?: boolean;
}

/**
 * A number, shown short and available in full.
 *
 * Three currency figures written out — `$20,000.00 · $20,000.00 · $20,000.00` —
 * did not fit the card that held them, in either language. The fix is not a
 * narrower card: it is that most figures on a panel are *scanned*, and a
 * scanned figure wants to be `$20K`.
 *
 * The exact value never goes away. It is the accessible name and the hover
 * title, so a screen reader reads `$20,000.00` while the eye reads `$20K`, and
 * nobody has to choose between the two. That pairing is the whole reason this
 * is a component rather than a call to `formatCompactNumber`.
 *
 * `compact={false}` is for the places where the exact figure *is* the content:
 * an invoice line, a balance, a value someone will type back in.
 */
/**
 * `tween` at the precision `target` is written to.
 *
 * `String(v)` rather than a log: the decimals of `0.1101` are what the caller
 * typed, and that is exactly the question being asked. Exponential notation is
 * the one shape it cannot read, and a figure large enough to reach it has no
 * decimals left to preserve anyway.
 */
function roundLike(tween: number, target: number): number {
  const written = String(target);
  const point = written.indexOf(".");
  const decimals = point < 0 || written.includes("e") ? 0 : written.length - point - 1;
  const scale = 10 ** decimals;
  return Math.round(tween * scale) / scale;
}

export const NumberValue = React.forwardRef<HTMLSpanElement, NumberValueProps>(function NumberValue(
  {
    value,
    currency,
    unit,
    percent = false,
    compact,
    compactFrom = 10_000,
    fractionDigits = 1,
    animateChanges = false,
    className,
    ...props
  },
  ref,
) {
  const locale = useLocale();
  const t = useTranslations("number-value");
  const word = unit ? t(`unit.${unit}`) : "";
  // The hook is called unconditionally and told to hold still when the caller
  // did not ask, because a hook behind an `if` is the one rule React has no
  // way to forgive.
  // What the eye reads while it moves. Everything else reads `value`, which is
  // why the tween can never put a wrong number into the accessibility tree.
  //
  // Rounded to the target's own precision, and that was a defect before it was
  // a line: `formatNumber` does not round, so a tween from 100 to 900 read
  // `144.294`, `213.983`, `246.965` — three decimals on a count of whole
  // things. The target says how precise this figure is meant to be, so an
  // integer counts in integers and a two-decimal amount keeps two.
  const tweened = useAnimatedValue(value, animateChanges);
  const drawn = animateChanges ? roundLike(tweened, value) : value;

  const exact = percent
    ? formatPercent(value, { locale, fractionDigits: 2 })
    : unit
      ? formatInUnit(value, { locale, unit, word })
      : currency
        ? formatCurrency(value, { locale, currency })
        : formatNumber(value, { locale });

  // A percentage is already short, and 999 is shorter than "999". Compaction
  // below the threshold makes a number longer, not clearer.
  const shortenable = !percent && Math.abs(value) >= compactFrom;
  const shorten = compact ?? shortenable;

  // Re-formatted every frame through `format.ts` rather than assembled from
  // digits — which is what makes the tween correct in Persian, where a digit
  // is not a character `parseInt` has ever heard of.
  const shown =
    shorten && !percent
      ? unit
        ? formatInUnit(drawn, { locale, unit, word, compact: true, fractionDigits })
        : currency
          ? formatCompactCurrency(drawn, { locale, currency, fractionDigits })
          : formatCompactNumber(drawn, { locale, fractionDigits })
      : percent
        ? formatPercent(drawn, { locale, fractionDigits: 2 })
        : unit
          ? formatInUnit(drawn, { locale, unit, word })
          : currency
            ? formatCurrency(drawn, { locale, currency })
            : formatNumber(drawn, { locale });

  // When nothing was shortened there is no second reading to offer, and a
  // duplicated string in the accessibility tree is noise. A tween is the
  // exception even when the two strings agree at rest: mid-flight the visible
  // one is a number that is not the value, and it must not be what is read
  // out — so the split is kept for as long as the caller has asked for motion.
  if (shown === exact && !animateChanges) {
    return (
      <span ref={ref} className={cn("tabular-nums", className)} {...props}>
        {shown}
      </span>
    );
  }

  return (
    // `relative`, so the exact figure below has this span as its containing
    // block. `sr-only` is `position: absolute`, and an absolute element is
    // clipped by a scroller only when the scroller is in its containing-block
    // chain — so in a table wider than its column, the figure escaped the
    // table's scroll box and took `/basic-tables` 255px sideways at 1024
    //. `TabsList` hit the same trap with this component in a tab.
    <span ref={ref} title={exact} className={cn("relative tabular-nums", className)} {...props}>
      <span aria-hidden="true">{shown}</span>
      <span className="sr-only">{exact}</span>
    </span>
  );
});

export default NumberValue;
