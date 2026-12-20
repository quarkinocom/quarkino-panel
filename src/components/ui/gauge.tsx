"use client";

import { useLocale, useTranslations } from "next-intl";
import * as React from "react";

import { NumberValue } from "@/components/ui/number-value";
import { cn } from "@/lib/cn";
import { formatPercent } from "@/lib/format";
import type { SeriesTone } from "@/lib/charts/palette";

export interface GaugeProps extends Omit<React.ComponentPropsWithoutRef<"figure">, "title"> {
  /** Already translated. Names the measure. */
  title: string;
  /** Where the value sits between `min` and `max`. */
  value: number;
  min?: number;
  max?: number;
  /**
   * A line the reader is comparing against — a target, a quota, a limit.
   *
   * `dataviz` asks for a **labelled** gauge or a bullet for "where is this
   * value against a target", and the marker is what makes it the second rather
   * than a dial with a number in it.
   */
  target?: { value: number; label: string };
  /** Meaning, not position. A gauge over its limit is danger, whatever its index. */
  tone?: SeriesTone;
  unit?: string;
}

const TONE_CLASS: Record<SeriesTone, string> = {
  primary: "bg-primary",
  info: "bg-info",
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger",
  neutral: "bg-foreground-subtle",
};

/**
 * A value against its range, drawn without a chart library.
 *
 * Deliberately SVG-free and Apex-free: a gauge is two rectangles and a marker,
 * and pulling in 149 KB to draw them would be the opposite of what
 * `performance-budget` asks. It is also the only chart form that renders on
 * the server, which matters because a gauge is usually the first number on a
 * screen.
 *
 * The value is text as well as width — `dataviz` forbids encoding by colour
 * alone, and a bar with no number is encoding by *length* alone, which fails
 * the same way for anybody reading it with a screen reader.
 */
export function Gauge({
  title,
  value,
  min = 0,
  max = 100,
  target,
  tone = "primary",
  unit,
  className,
  ...props
}: GaugeProps) {
  const t = useTranslations("charts");
  const locale = useLocale();

  const span = Math.max(1, max - min);
  const clamp = (input: number) => Math.min(Math.max((input - min) / span, 0), 1);
  const fraction = clamp(value);

  return (
    <figure {...props} className={cn("flex flex-col gap-2", className)}>
      <figcaption className="flex items-baseline justify-between gap-3">
        <span className="text-theme-sm text-foreground-muted">{title}</span>
        <NumberValue
          value={value}
          currency={unit}
          compact={false}
          className="text-theme-sm text-foreground font-medium tabular-nums"
        />
      </figcaption>

      <div
        role="meter"
        aria-label={title}
        aria-valuenow={value}
        aria-valuemin={min}
        aria-valuemax={max}
        // The number in words, because `aria-valuenow` is read as a bare digit
        // and a reader needs the unit with it.
        aria-valuetext={formatPercent(fraction, { locale })}
        className="bg-surface-sunken relative h-2 w-full overflow-hidden rounded-full"
      >
        <div
          className={cn("transition-size h-full rounded-full", TONE_CLASS[tone])}
          style={{ inlineSize: `${fraction * 100}%` }}
        />
        {target && (
          // A marker, not a colour change: the threshold has to be visible
          // whether or not the value has crossed it.
          <span
            aria-hidden="true"
            title={target.label}
            className="bg-foreground inset-block-0 absolute w-0.5"
            style={{ insetInlineStart: `${clamp(target.value) * 100}%` }}
          />
        )}
      </div>

      {target && (
        <p className="text-theme-xs text-foreground-subtle">
          {t("target", { label: target.label })}
        </p>
      )}
    </figure>
  );
}
