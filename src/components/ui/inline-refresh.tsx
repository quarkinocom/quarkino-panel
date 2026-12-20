"use client";

import * as React from "react";

import { Spinner } from "@/components/ui/spinner";
import { useDelayedFlag } from "@/hooks/useDelayedFlag";
import { cn } from "@/lib/cn";

export interface InlineRefreshProps extends React.ComponentPropsWithoutRef<"span"> {
  refreshing: boolean;
  /** Announced politely when the new value lands. Omit to stay silent. */
  announcement?: string;
  children: React.ReactNode;
}

/**
 * A value that is being re-fetched while it is on screen.
 *
 * The rule this exists to enforce: **the stale value stays visible.** Swapping
 * a metric for a spinner destroys the information the operator came for and
 * makes a working panel feel like a broken one — they came to read the number,
 * and the old number is still very nearly right.
 *
 * So the number stays, dimmed slightly, with a small spinner beside it. When
 * the new value arrives it simply replaces the old one.
 */
export const InlineRefresh = React.forwardRef<HTMLSpanElement, InlineRefreshProps>(
  function InlineRefresh({ refreshing, announcement, children, className, ...props }, ref) {
    const showSpinner = useDelayedFlag(refreshing);

    return (
      <span ref={ref} {...props} className={cn("inline-flex items-center gap-2", className)}>
        <span className={cn("transition-opacity", showSpinner && "opacity-60")}>{children}</span>
        {showSpinner && <Spinner size="sm" className="text-foreground-subtle" />}
        {/* Politely, and without moving focus: the operator is reading, not
            waiting to be interrupted. */}
        <span aria-live="polite" className="sr-only">
          {refreshing ? "" : (announcement ?? "")}
        </span>
      </span>
    );
  },
);
