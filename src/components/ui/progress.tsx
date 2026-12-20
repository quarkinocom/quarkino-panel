"use client";

import { cva, type VariantProps } from "class-variance-authority";
import { useLocale, useTranslations } from "next-intl";
import * as React from "react";

import type { StatusTone } from "@/components/ui/status-chip";
import { readProgress, progressPercent, progressFillPercent } from "@/components/ui/progress-value";
import { useDelayedFlag } from "@/hooks/useDelayedFlag";
import { cn } from "@/lib/cn";
import { formatPercent } from "@/lib/format";

/**
 * The six tones, borrowed from `StatusChip` rather than redeclared.
 *
 * A row that carries both — a chip saying what happened and a bar saying how
 * far — must not be able to say `danger` in one and something else in the
 * other. One vocabulary, imported.
 */
export type ProgressTone = StatusTone;

/** How the figure beside the bar is worded. */
export type ProgressReadout = "percent" | "ratio" | "none";

/**
 * Where the label and the figure sit relative to the rail.
 *
 * `stacked` is what this has always been and stays the default, so no existing
 * call site moves: a caption line, then the rail under it, then an optional
 * description. It is right for a bar that is the subject of the region it is
 * in — a job, an upload, a step counter.
 *
 * `inline` puts all three on one line, and it exists because a **table cell**
 * cannot afford two. Measured before it was written: stacked with the label
 * hidden is still a 20px caption line, a 6px gap and the rail, which is 30–34px
 * against `DataTable`'s 40px row and grows every row on the list by about 14.
 * Two of the sixteen screens surveyed have a meter in a cell, and in
 * both the figure is beside the bar rather than over it.
 *
 * It is a variant rather than a second component because the hard half is
 * already here and would have had to be forked to move a figure: the
 * `role="progressbar"` that distinguishes this from `Gauge`'s `role="meter"`,
 * the tone vocabulary shared with `StatusChip`, the reading in
 * `aria-valuetext`, the indeterminate sweep, and the delay threshold.
 * `component-standards`: *"if you find yourself copying a primitive to change
 * one thing, that thing is a missing variant."*
 */
export type ProgressLayout = "stacked" | "inline";

const rail = cva("relative w-full overflow-hidden rounded-full", {
  variants: {
    size: { sm: "h-1", md: "h-2" },
  },
  defaultVariants: { size: "md" },
});

/**
 * The fill, as a background. Meaning, not position — five bars in a list share
 * one tone unless one of them means something, which is the rule `Gauge`
 * already records and the rule the source treatment broke by colouring five
 * rails blue, orange, sky, teal and amber by their index.
 */
const TONE_CLASS: Record<ProgressTone, string> = {
  neutral: "bg-foreground-subtle",
  info: "bg-info",
  progress: "bg-primary",
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger",
};

/**
 * The unfilled part of the rail, as a tint of the same tone — and **not**
 * `bg-surface-sunken`, which is what the first draft used and what `Gauge`
 * still uses.
 *
 * Measured on the page rather than assumed: in the dark theme
 * `--color-surface-sunken` and `--color-background` are the same value,
 * `#101828`, so a sunken rail on a dark page is not a faint rail — it is no
 * rail. The unfilled part is where "how much is left" lives, and at 0 % the
 * whole bar disappears and leaves a label floating over nothing.
 *
 * A tint of the tone is visible over either theme's background *and* stays
 * distinct from the fill, without a new token and without a second colour
 * decision per tone. It is also the one thing the source treatment got right:
 * `bg-blue-500/20` under `bg-blue-500`.
 */
const TRACK_CLASS: Record<ProgressTone, string> = {
  neutral: "bg-foreground-subtle/20",
  info: "bg-info/20",
  progress: "bg-primary/20",
  success: "bg-success/20",
  warning: "bg-warning/20",
  danger: "bg-danger/20",
};

export interface ProgressProps
  extends Omit<React.ComponentPropsWithoutRef<"div">, "children">, VariantProps<typeof rail> {
  /**
   * Already translated. Names the task, and is the progressbar's accessible
   * name whether or not it is drawn.
   */
  label: string;
  /**
   * How far along. **Omit it to say the fraction is not knowable** — the bar
   * then sweeps and carries no `aria-valuenow`, which is how ARIA spells
   * "indeterminate". Do not pass an invented number to avoid the sweep.
   */
  value?: number;
  /** The finish line. A `max` of zero says there is nothing to do at all. */
  max?: number;
  tone?: ProgressTone;
  /**
   * `percent` prints 62 %, `ratio` prints "3 of 5", `none` leaves the rail on
   * its own. `ratio` is for a task counted in whole things — steps, files,
   * records — where the two numbers say more than the division does.
   *
   * **`none` is the one to think about.** Measured on the page: a mid-luminance
   * fill (`warning`, `success`, `info`) against any track lighter than itself
   * tops out at 2.3–3.0 : 1 in the light theme, and no track colour can lift it
   * — pure white only reaches 2.3 against `warning`. So the figure is not
   * decoration; it is how the value survives a bar whose edge somebody cannot
   * make out, which is the same argument `Gauge` records for its own number.
   * Reach for `none` only where the figure is already on screen beside it.
   * A screen reader gets the reading either way, through `aria-valuetext`.
   */
  readout?: ProgressReadout;
  /**
   * One line or three. See {@link ProgressLayout}.
   *
   * `inline` is for a bar inside a row somebody is scanning; `stacked` is for
   * one that is the subject of the region it sits in.
   */
  layout?: ProgressLayout;
  /** A second line under the bar, already translated. What is happening, or why it stopped. */
  description?: string;
  /** Keeps the label for a screen reader and takes it off the screen. */
  labelHidden?: boolean;
  /**
   * The 200 ms threshold from `loading-and-feedback`, on by default because
   * this is an indicator of a wait and a bar that flashes on a fast task makes
   * a quick panel feel slow.
   *
   * Turn it **off** where the bar is furniture rather than a wait — a step
   * counter, a quota, a completion score. Those are not waiting for anything
   * and should be on screen from the first frame.
   */
  delayed?: boolean;
}

/**
 * A task in flight, with the part of it that is done.
 *
 * This is the one waiting situation `loading-and-feedback`'s table has no row
 * for, and the omission is deliberate rather than an oversight: `RouteProgress`
 * says in its own comment that the panel cannot know how far a navigation has
 * got and that a bar pretending to would be lying. When the fraction genuinely
 * *is* known — bytes sent, records imported, step three of five — none of the
 * five existing answers fits, and this is the sixth.
 *
 * **It is not a `Gauge`,** though they draw the same two rectangles. A gauge is
 * `role="meter"`: a level inside a range, which can go up or down and never
 * finishes. This is `role="progressbar"`: a task advancing to an end. Assistive
 * technology says different things about the two, so the choice between them is
 * not styling.
 *
 * The number beside the bar is not `Math.round` of the fraction —
 * `progress-value.ts` has the reason, and it is that a bar reading 100 % while
 * it is still running is the panel telling an operator it has finished.
 */
export const Progress = React.forwardRef<HTMLDivElement, ProgressProps>(function Progress(
  {
    label,
    value,
    max = 100,
    tone = "progress",
    size,
    readout = "percent",
    layout = "stacked",
    description,
    labelHidden = false,
    delayed = true,
    className,
    ...props
  },
  ref,
) {
  const t = useTranslations("feedback");
  const locale = useLocale();
  const id = React.useId();

  // Always mounted, only faded: the box holds its space from the first frame,
  // so a bar that arrives after the threshold does not push the rest of the
  // row down when it does.
  const shown = useDelayedFlag(true);
  const visible = !delayed || shown;

  const reading = readProgress(value, max);
  const determinate = reading.kind === "determinate" && reading.fraction !== null;

  // The reading, worded once. It is computed even when `readout` is "none",
  // because that prop decides whether the figure is *drawn* — not whether a
  // screen reader gets one. Without it the bar falls back to announcing
  // `aria-valuenow` as a bare digit, and "sixty-two" is not "sixty-two
  // percent".
  const readingText = !determinate
    ? null
    : readout === "ratio"
      ? t("progress-ratio", { value: reading.value ?? 0, max: reading.max })
      : formatPercent(progressPercent(reading.fraction ?? 0) / 100, { locale });

  const figure = readout === "none" ? null : readingText;
  const inline = layout === "inline";

  const labelNode = (
    <span
      id={`${id}-label`}
      // On one line a wrapping label is what *takes* the rail: measured on
      // `/catalog/Progress` at 224px, a three-line Persian label left the bar
      // 141px of the row and the rail 0 — a meter that has stopped meaning
      // anything while still being on screen and still announcing a value. So
      // inline clips it and keeps the whole of it in `title`; stacked has its
      // own line and wraps, which is what it has always done.
      title={inline ? label : undefined}
      // `min-w-0` so a label longer than the rail wraps rather than
      // refusing to shrink and squeezing the reading beside it.
      className={cn(
        "text-theme-sm text-foreground-muted min-w-0",
        inline && "truncate",
        labelHidden && "sr-only",
      )}
    >
      {label}
    </span>
  );

  const figureNode = figure && (
    // `ms-auto` rather than `justify-between`, because a hidden label is
    // `position: absolute` and would leave the figure at the start.
    //
    // `shrink-0 whitespace-nowrap` because the label wins every fight for
    // width and the reading loses none: at 224px with a wrapped Persian
    // label, "۶۲ از ۱۰۰" broke across two lines inside 34px. The reading
    // is the one thing on this component somebody is actually here to
    // read, and a number split over two lines is not one.
    <span
      className={cn(
        "text-theme-sm text-foreground shrink-0 font-medium whitespace-nowrap tabular-nums",
        // On one line the figure is already at the end of the row and the
        // rail before it has the `flex-1`; `ms-auto` there would push it
        // against the edge and leave a gap the reader reads as a break.
        inline ? "ms-1" : "ms-auto",
      )}
    >
      {figure}
    </span>
  );

  const railNode = (
    <div
      role="progressbar"
      aria-labelledby={`${id}-label`}
      aria-describedby={description ? `${id}-description` : undefined}
      // A range only where there is one. With nothing to do, `aria-valuemax`
      // of 0 would be a range whose top equals its bottom — a shape ARIA has
      // no reading for — so both bounds go and the role falls back to its own
      // defaults, which is harmless with no `aria-valuenow` beside them.
      aria-valuemin={reading.kind === "nothing" ? undefined : 0}
      aria-valuemax={reading.kind === "nothing" ? undefined : reading.max}
      // Omitted when there is no fraction to report. That is not a missing
      // attribute — it is the attribute's absence carrying the meaning.
      aria-valuenow={determinate ? (reading.value ?? undefined) : undefined}
      aria-valuetext={readingText ?? undefined}
      className={cn(
        rail({ size }),
        TRACK_CLASS[tone],
        reading.kind === "nothing" && "opacity-60",
        // The rail absorbs the slack on one line, and it has a floor.
        // `flex-1` alone is `flex: 1 1 0%` — a basis of nothing that only
        // *grows* into what is left — so a label and a reading that between
        // them fill the row leave the rail at zero. Measured, not feared: at
        // 224px with a long Persian label the rail came out **0px wide**, and
        // nothing failed. 64px is the floor because a bar shorter than that
        // cannot show a fraction anybody can read, and the label is the thing
        // that gives way for it.
        inline && "min-w-16 flex-1",
      )}
    >
      {reading.kind === "indeterminate" ? (
        // Travels by `inset-inline-start`, never a transform: a transform is
        // the one thing logical properties do not cover, and the source's
        // `translateX(-100%) → translateX(100%)` shimmer runs backwards in a
        // right-to-left panel with no CSS error to show for it.
        <span
          aria-hidden="true"
          className={cn(
            "progress-sweep animate-progress-sweep absolute inset-y-0 w-2/5 rounded-full",
            TONE_CLASS[tone],
          )}
        />
      ) : (
        <div
          aria-hidden="true"
          className={cn("transition-size h-full rounded-full", TONE_CLASS[tone])}
          style={{
            inlineSize: `${determinate ? progressFillPercent(reading.fraction ?? 0) : 0}%`,
          }}
        />
      )}
    </div>
  );

  const descriptionNode = description && (
    <p id={`${id}-description`} className="text-theme-xs text-foreground-subtle">
      {description}
    </p>
  );

  return (
    <div
      ref={ref}
      {...props}
      className={cn(
        "flex w-full transition-opacity",
        // One line, or a caption over a rail. The description keeps its own
        // line in both — a sentence about why a job stopped beside a 4px rail
        // is a sentence nobody finds.
        inline ? "flex-col gap-1" : "flex-col gap-1.5",
        visible ? "opacity-100" : "opacity-0",
        className,
      )}
    >
      {inline ? (
        <div className="flex w-full items-center gap-2">
          {labelNode}
          {railNode}
          {figureNode}
        </div>
      ) : (
        <>
          <div className="flex items-baseline gap-3">
            {labelNode}
            {figureNode}
          </div>
          {railNode}
        </>
      )}

      {descriptionNode}
    </div>
  );
});
