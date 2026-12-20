"use client";

import * as React from "react";

import { Heading } from "@/components/ui/heading-level";
import { ICON_HALO } from "@/components/ui/icon-halo";
import { cn } from "@/lib/cn";

/**
 * The two things an operator can be looking at when a region shows no rows.
 *
 * They are different facts and they must not look the same. "No records yet"
 * says the system has never had one; "0 this week" says the system counted,
 * correctly, and the answer was none. `ux` is blunt about the cost of
 * conflating them: it makes a working system look broken, and an operator who
 * cannot tell a working zero from a failed query stops trusting the panel.
 */
export type EmptyStateVariant = "empty" | "zero";

interface EmptyStateBase extends Omit<React.ComponentPropsWithoutRef<"div">, "title"> {
  /** What is not here. Comes from the caller, so the base names no resource. */
  title: React.ReactNode;
  /** Why it is not here, or what would put something here. */
  description?: React.ReactNode;
  /** Replaces the default glyph. Decorative — give it `aria-hidden`. */
  icon?: React.ReactNode;
  /**
   * The next step, and **not optional**.
   *
   * `ux`: an empty list is a place to put the button that fills it. That rule
   * survives review roughly once; it survives forever if an empty state
   * without a next step does not compile. So this is required, and the
   * constraint lives in the type rather than in a checklist.
   */
  action: React.ReactNode;
  /** A second, quieter route — "import instead", "read the guide". */
  secondaryAction?: React.ReactNode;
  /**
   * The title's heading level. Defaults to the level where the state sits
   * (`heading-level.ts`).
   *
   * **A heading, decided rather than defaulted.** The title was a `<p>` drawn
   * like a heading, so an operator moving by heading never learnt that a list
   * was empty. The other answer on the table — a title that only names its
   * box — reaches the same person only once they tab onto the action. The
   * reason it was a `<p>` was that no level is right everywhere, and the
   * context is what answers that. The `zero` variant's title stays a label:
   * it sits beside the figure it names, and the figure is the reading.
   */
  level?: number;
}

/**
 * `zero` carries the value it is reporting, for the same reason `action` is
 * required: a zero state that does not show the zero is an empty state
 * wearing the wrong label, and the type is where that gets settled.
 */
export type EmptyStateProps =
  | ({ variant?: "empty"; value?: never } & EmptyStateBase)
  | ({ variant: "zero"; value: React.ReactNode } & EmptyStateBase);

/**
 * Nothing to show, said in one of the two ways it can be true.
 *
 * The visual split is deliberate and not decoration:
 *
 * - **empty** is a *placeholder* — centred, dashed, generous, with a primary
 *   button. It reads as a space waiting to be filled, because that is what it
 *   is.
 * - **zero** is a *measurement* — a solid card, the figure set large in
 *   tabular figures beside its label, with a quiet action. It reads as data,
 *   because a genuine zero is data.
 *
 * Somebody scanning a dashboard has to be able to tell those apart without
 * reading either of them.
 */
export const EmptyState = React.forwardRef<HTMLDivElement, EmptyStateProps>(function EmptyState(
  {
    variant = "empty",
    value,
    title,
    description,
    icon,
    action,
    secondaryAction,
    level,
    className,
    ...props
  },
  ref,
) {
  if (variant === "zero") {
    return (
      <div
        ref={ref}
        {...props}
        className={cn(
          // `panel`, not `surface`: this box is never the outermost one. It
          // stands inside a card, a section, a popover or the notification
          // panel, which is exactly what `Alert` is — and five boxes moved
          // of this shape to `panel` on that argument. Measured before it was
          // changed: at `surface` it drew a 12px corner 12 to 16px inside
          // another 12px corner in `Popover`, `NotificationCentre` and `Card`.
          "border-border bg-surface rounded-panel flex flex-col gap-3 border p-5",
          className,
        )}
      >
        <div className="flex items-baseline gap-3">
          {/* Tabular figures because this number sits in a row of others and
              a proportional zero makes the column jitter on every refresh. */}
          <span className="text-title-sm text-foreground font-semibold tabular-nums">{value}</span>
          <span className="text-theme-sm text-foreground-muted font-medium">{title}</span>
        </div>
        {description && (
          <p className="text-theme-sm text-foreground-subtle leading-prose">{description}</p>
        )}
        <div className="flex flex-wrap items-center gap-2">
          {action}
          {secondaryAction}
        </div>
      </div>
    );
  }

  return (
    <div
      ref={ref}
      {...props}
      className={cn(
        // The same argument as the `zero` variant above.
        "border-border rounded-panel flex flex-col items-center gap-3 border border-dashed px-6 py-12 text-center",
        className,
      )}
    >
      <span className={cn(ICON_HALO, "bg-surface-sunken text-foreground-subtle h-12 w-12")}>
        {icon ?? <EmptyGlyph />}
      </span>
      <Heading level={level} className="text-theme-xl text-foreground font-medium">
        {title}
      </Heading>
      {description && (
        <p className="text-theme-sm text-foreground-subtle leading-prose max-w-sm text-balance">
          {description}
        </p>
      )}
      <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
        {action}
        {secondaryAction}
      </div>
    </div>
  );
});

/**
 * An open tray. Decoration, so it is hidden: the words beside it already say
 * what it means, and a screen reader reading "image" here learns nothing.
 */
function EmptyGlyph() {
  return (
    <svg
      className="h-6 w-6"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3 14h4l1.5 2.5h7L17 14h4" />
      <path d="M4.5 6.5 3 14v4a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-4l-1.5-7.5A2 2 0 0 0 17.5 5h-11a2 2 0 0 0-2 1.5Z" />
    </svg>
  );
}
