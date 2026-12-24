"use client";

import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";

import { cn } from "@/lib/cn";

/**
 * Six tones, named for what they **mean to the reader**, never for a domain.
 *
 * This is the whole reason the component exists in the base. "Fulfilled",
 * "running", "published" and "merged" are four products' words for one fact —
 * *it finished, and it worked* — and a base that learns any of them is a base
 * the other fork cannot take. So the tone is `success`, and the word beside it
 * comes from the caller's translation file.
 *
 * `progress` is separate from `info` on purpose: "queued" and "running" look
 * identical to an operator scanning a list, and the difference is the one they
 * are actually looking for.
 */
export type StatusTone = "neutral" | "info" | "progress" | "success" | "warning" | "danger";

/** Exported so a consumer can iterate the tones without re-deriving them. */
export const statusTones: readonly StatusTone[] = [
  "neutral",
  "info",
  "progress",
  "success",
  "warning",
  "danger",
];

/**
 * `-strong` and not `text-success`, and the difference is measured.
 *
 * The status colour is designed as a fill; set as 12px text on its own tint it
 * came in at 3.3–4.4 against that tint, where AA for body text is 4.5. On a
 * chip whose entire content is one short word, that word failing contrast is
 * the component failing.
 */
export const statusChipVariants = cva(
  "rounded-chip inline-flex max-w-full items-center gap-1.5 font-medium whitespace-nowrap",
  {
    variants: {
      tone: {
        neutral: "bg-surface-raised text-foreground-muted",
        info: "bg-info-subtle text-info-strong",
        progress: "bg-primary-subtle text-primary-strong",
        success: "bg-success-subtle text-success-strong",
        warning: "bg-warning-subtle text-warning-strong",
        danger: "bg-danger-subtle text-danger-strong",
      },
      size: {
        sm: "px-2 py-0.5 text-theme-xs",
        md: "px-2.5 py-1 text-theme-sm",
      },
    },
    defaultVariants: { size: "sm" },
  },
);

export interface StatusChipProps
  extends
    Omit<React.ComponentPropsWithoutRef<"span">, "color">,
    VariantProps<typeof statusChipVariants> {
  /**
   * Required, with no default.
   *
   * A tone that defaults to `neutral` is a tone that goes missing quietly: the
   * chip renders, nothing errors, and an operator reads "Failed" in grey.
   */
  tone: StatusTone;
  /** The word. Already translated — the base supplies none. */
  children: React.ReactNode;
  /**
   * Cross-fade the word and the glyph when the status changes in place — a
   * record going from *Building* to *Running* while the operator watches
   *. Never on the first render, and never announced: the chip is not a
   * live region, for the reason below. The two words share one grid cell for
   * the length of the fade, so the chip holds the wider one's width and
   * nothing beside it moves while it happens.
   *
   * A change is a new tone or a new word, so the word has to be text for a
   * change of word alone to be seen.
   */
  animateChanges?: boolean;
  /**
   * A phrase rather than a word: it wraps onto a second line where the room
   * ends, instead of being cut short. Not with `animateChanges`.
   */
  wrap?: boolean;
}

/** What a change is compared on. A node that is not text cannot be compared, so only the tone counts. */
const signatureOf = (tone: StatusTone, children: React.ReactNode) =>
  `${tone}\u0000${typeof children === "string" || typeof children === "number" ? children : ""}`;

/**
 * One state of a record, with a tone, a word, and a shape.
 *
 * The shape is the point. `a11y-rtl` forbids signalling state by colour alone,
 * and a row of chips that differ only in hue fails that for roughly one in
 * twelve men reading it — on the exact screen where "failed" versus "finished"
 * is the whole message. Each tone therefore gets its own glyph, and the glyphs
 * are different *shapes*, not one shape recoloured.
 *
 * Static by design: no `role="status"`. A chip that re-renders in place inside
 * a table would announce itself on every poll. Where a status genuinely
 * changes under the operator, the caller puts the live region around the
 * region that changed.
 */
export const StatusChip = React.forwardRef<HTMLSpanElement, StatusChipProps>(function StatusChip(
  { tone, size, children, animateChanges = false, wrap = false, className, ...props },
  ref,
) {
  // The last status drawn, and the one leaving while the new one arrives.
  // Held as state and updated during render — the guarded form, because an
  // effect would draw the new word for one frame before the fade began.
  const signature = signatureOf(tone, children);
  const [last, setLast] = React.useState({ signature, tone, children, generation: 0 });
  const [leaving, setLeaving] = React.useState<{
    tone: StatusTone;
    children: React.ReactNode;
  } | null>(null);
  if (signature !== last.signature) {
    setLast({ signature, tone, children, generation: last.generation + 1 });
    if (animateChanges) setLeaving({ tone: last.tone, children: last.children });
  }

  if (!animateChanges) {
    return (
      <span
        ref={ref}
        {...props}
        className={cn(statusChipVariants({ tone, size }), wrap && "whitespace-normal", className)}
      >
        <StatusToneGlyph tone={tone} />
        <span className={wrap ? "min-w-0" : "min-w-0 truncate"}>{children}</span>
      </span>
    );
  }

  return (
    <span
      ref={ref}
      {...props}
      className={cn(
        statusChipVariants({ tone, size }),
        // The fill and the border follow the tone over the same 150ms.
        "transition-colors duration-150",
        className,
      )}
    >
      <span className="inline-grid min-w-0">
        <span
          // A fresh element per change, so the fade runs again on the next
          // one; none on the first render, which is not a change.
          key={last.generation}
          className={cn(
            "col-start-1 row-start-1 inline-flex min-w-0 items-center gap-1.5",
            leaving && "animate-chip-in",
          )}
        >
          <StatusToneGlyph tone={tone} />
          <span className="min-w-0 truncate">{children}</span>
        </span>
        {leaving && (
          <span
            // Gone for a screen reader from the first frame: the new word is
            // the status, and the old one is only on its way out.
            aria-hidden="true"
            className={cn(
              "animate-chip-out col-start-1 row-start-1 inline-flex min-w-0 items-center gap-1.5",
              // Its own ink, so the old word does not borrow the new tone.
              TONE_INK[leaving.tone],
            )}
            onAnimationEnd={() => setLeaving(null)}
          >
            <StatusToneGlyph tone={leaving.tone} />
            <span className="min-w-0 truncate">{leaving.children}</span>
          </span>
        )}
      </span>
    </span>
  );
});

/** The text colour of each tone, for a word drawn inside a chip of another. */
const TONE_INK: Record<StatusTone, string> = {
  neutral: "text-foreground-muted",
  info: "text-info-strong",
  progress: "text-primary-strong",
  success: "text-success-strong",
  warning: "text-warning-strong",
  danger: "text-danger-strong",
};

/**
 * Six distinguishable shapes at ten pixels.
 *
 * Hidden from assistive technology: the label beside it already says the same
 * thing, and announcing both means hearing every status twice.
 *
 * Exported because `StatusSteps` draws the same six states in a sequence, and
 * a "failed" that is a cross in a chip and something else in a timeline is the
 * same defect `menu-parts` exists to prevent — one fact, drawn two ways,
 * depending on which component the operator happened to be looking at.
 */
export function StatusToneGlyph({ tone }: { tone: StatusTone }) {
  const shared = {
    className: "h-2.5 w-2.5 shrink-0",
    viewBox: "0 0 10 10",
    "aria-hidden": true,
  } as const;
  const stroke = {
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.6,
    strokeLinecap: "round",
    strokeLinejoin: "round",
  } as const;

  switch (tone) {
    // Hollow: nothing has happened to this record yet.
    case "neutral":
      return (
        <svg {...shared}>
          <circle cx="5" cy="5" r="3.4" {...stroke} />
        </svg>
      );
    // Solid: a definite, unremarkable fact.
    case "info":
      return (
        <svg {...shared}>
          <circle cx="5" cy="5" r="3.6" fill="currentColor" />
        </svg>
      );
    // Half-filled: under way, part done. Reads as motion without animating,
    // which matters under prefers-reduced-motion and in a printed screenshot.
    case "progress":
      return (
        <svg {...shared}>
          <circle cx="5" cy="5" r="3.4" {...stroke} />
          <path d="M5 1.6a3.4 3.4 0 0 1 0 6.8Z" fill="currentColor" />
        </svg>
      );
    case "success":
      return (
        <svg {...shared}>
          <path d="M1.6 5.3 4 7.6l4.4-5" {...stroke} />
        </svg>
      );
    case "warning":
      return (
        <svg {...shared}>
          <path d="M5 1.4 9 8.4H1Z" {...stroke} />
        </svg>
      );
    case "danger":
      return (
        <svg {...shared}>
          <path d="M2.2 2.2 7.8 7.8M7.8 2.2 2.2 7.8" {...stroke} />
        </svg>
      );
  }
}
