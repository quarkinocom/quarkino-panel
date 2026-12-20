"use client";

import { useTranslations } from "next-intl";
import * as React from "react";

import { StatusToneGlyph, type StatusTone } from "@/components/ui/status-chip";
import { cn } from "@/lib/cn";

/**
 * Where a record sits in a sequence of stages.
 *
 * Five states, and none of them is a domain word. A build, a case, a payout
 * and a rollout are the same shape to this component: a list of stages, one of
 * which is the one you are at, some of which are behind you, and — the state
 * hand-rolled versions always forget — one of which may be where the whole
 * thing stopped.
 *
 * `skipped` is here because a real state machine has optional stages, and
 * drawing a skipped stage as `upcoming` tells the operator the record is going
 * to come back to it.
 */
export type StatusStepState = "done" | "current" | "upcoming" | "failed" | "skipped";

export interface StatusStep {
  id: string;
  /** Already translated. The base names no stage. */
  label: string;
  description?: string;
  /**
   * Overrides the state derived from this step's position relative to
   * `current`. This is how a sequence says it *stopped* here rather than that
   * it is still working here.
   */
  state?: StatusStepState;
  /** A formatted timestamp or actor, already localised by the caller. */
  meta?: React.ReactNode;
}

export interface StatusStepsProps extends Omit<React.ComponentPropsWithoutRef<"ol">, "children"> {
  steps: StatusStep[];
  /** The `id` of the stage the record is at now. */
  current: string;
  orientation?: "horizontal" | "vertical";
  /** Names the sequence, since an unlabelled list of five words is not one. */
  label: string;
}

/** `done` and `failed` are the same shape as their chips, on purpose. */
const stateTone: Record<StatusStepState, StatusTone> = {
  done: "success",
  current: "progress",
  upcoming: "neutral",
  failed: "danger",
  skipped: "neutral",
};

/** Same pairing rule as the chip: a tint takes the `-strong` foreground. */
const markerRing: Record<StatusStepState, string> = {
  done: "border-success/40 bg-success-subtle text-success-strong",
  current: "border-primary bg-primary-subtle text-primary-strong",
  upcoming: "border-border bg-surface text-foreground-subtle",
  failed: "border-danger/40 bg-danger-subtle text-danger-strong",
  skipped: "border-border bg-surface-sunken text-foreground-subtle",
};

/**
 * The stages, in order, with the current one marked.
 *
 * It is an `<ol>` because it is one: the order carries meaning, and that gets
 * a screen reader "3 of 5" for free rather than having it written into a
 * label that then has to be kept in step. The current stage carries
 * `aria-current="step"`, and every stage carries its state as a word — the
 * glyph and the colour are for the eye, and neither survives being read
 * aloud.
 *
 * Direction needs no special case here. The connectors are flex children, so
 * they follow the document direction; there is no `translate-x` to mirror,
 * which is the thing `a11y-rtl` warns a logical-property sweep walks past.
 */
export const StatusSteps = React.forwardRef<HTMLOListElement, StatusStepsProps>(
  function StatusSteps(
    { steps, current, orientation = "horizontal", label, className, ...props },
    ref,
  ) {
    const t = useTranslations("feedback");
    const currentIndex = steps.findIndex((step) => step.id === current);

    // A `current` that names no step is a caller bug, not a rendering
    // decision. Treating it as "before the first step" would draw a plausible
    // sequence with nothing marked, which is the failure that gets shipped.
    if (process.env.NODE_ENV !== "production" && currentIndex === -1) {
      throw new Error(
        `<StatusSteps current="${current}"> does not match any step id: ${steps
          .map((step) => step.id)
          .join(", ")}`,
      );
    }

    const vertical = orientation === "vertical";

    return (
      <ol
        ref={ref}
        aria-label={label}
        {...props}
        className={cn(vertical ? "flex flex-col" : "flex items-start", className)}
      >
        {steps.map((step, index) => {
          const derived: StatusStepState =
            step.state ??
            (index < currentIndex ? "done" : index === currentIndex ? "current" : "upcoming");
          const last = index === steps.length - 1;

          return (
            <li
              key={step.id}
              aria-current={derived === "current" ? "step" : undefined}
              className={cn(
                "relative",
                // `flex-initial` on the last step, not `flex-none`. Both stop
                // it stretching to fill a row it does not need — that is what
                // the rule was for, since there is no connector after it — but
                // `flex-none` also refuses to *shrink*, so a narrow row could
                // not squeeze the one step that had room to give and pushed
                // the page sideways instead (5px at 1024).
                vertical ? "flex gap-3 pb-6 last:pb-0" : "flex-1 last:flex-initial",
              )}
            >
              {vertical ? (
                <div className="flex flex-col items-center self-stretch">
                  <Marker state={derived} />
                  {!last && <span className="bg-border mt-1 w-px flex-1" aria-hidden="true" />}
                </div>
              ) : (
                <div className="flex items-center">
                  <Marker state={derived} />
                  {!last && <span className="bg-border mx-2 h-px flex-1" aria-hidden="true" />}
                </div>
              )}

              <div className={cn(vertical ? "pb-1" : "mt-2 pe-4")}>
                <p
                  className={cn(
                    "text-theme-sm font-medium",
                    derived === "upcoming" || derived === "skipped"
                      ? "text-foreground-subtle"
                      : "text-foreground",
                  )}
                >
                  {step.label}
                  {/* The state in words. Everything else about it — the glyph,
                      the ring, the colour — is invisible to a screen reader. */}
                  <span className="sr-only"> ({t(`step-${derived}`)})</span>
                </p>
                {step.description && (
                  <p className="text-theme-xs text-foreground-subtle mt-0.5">{step.description}</p>
                )}
                {step.meta && (
                  <p className="text-theme-xs text-foreground-subtle mt-0.5 tabular-nums">
                    {step.meta}
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    );
  },
);

function Marker({ state }: { state: StatusStepState }) {
  return (
    <span
      className={cn(
        "rounded-control flex h-6 w-6 shrink-0 items-center justify-center border",
        markerRing[state],
      )}
    >
      {state === "skipped" ? (
        <svg className="h-2.5 w-2.5" viewBox="0 0 10 10" aria-hidden="true">
          <path
            d="M2 5h6"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </svg>
      ) : (
        <StatusToneGlyph tone={stateTone[state]} />
      )}
    </span>
  );
}
