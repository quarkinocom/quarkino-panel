"use client";

import { useTranslations } from "next-intl";
import * as React from "react";

import { ErrorState } from "@/components/ui/error-state";
import { Spinner } from "@/components/ui/spinner";
import { useDelayedFlag } from "@/hooks/useDelayedFlag";
import { cn } from "@/lib/cn";

/** The five states `component-standards` requires of anything rendering data. */
export type SectionStatus = "loading" | "error" | "empty" | "partial" | "ready";

export interface SectionProps extends React.ComponentPropsWithoutRef<"section"> {
  status: SectionStatus;
  /** Shaped like the content. See `Skeleton` for how to build one. */
  skeleton?: React.ReactNode;
  /** The normalised `AppError.message`. Never a raw exception. */
  errorMessage?: React.ReactNode;
  /** A backend may return one; quoting it to support is how a user gets helped. */
  requestId?: string;
  onRetry?: () => void;
  /** When the server asked to be asked again, in epoch milliseconds. */
  retryAt?: number;
  /**
   * Empty is not zero. Say which, and offer the action that would fill it.
   *
   * There is deliberately no default. A region that can be empty and has not
   * been told what its empty looks like is a region that will ship the
   * sentence "Nothing here yet" with no way forward — which is the exact
   * anti-pattern `EmptyState` was built to make unconstructible, and leaving a
   * fallback here would have left the back door open. So it throws in
   * development and degrades to a bare sentence in production, the same
   * refusal shape the adapter uses for a query it cannot express.
   */
  empty?: React.ReactNode;
  /** For anything batched: per-record results, not one aggregate verdict. */
  partial?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * One region, and every state it can be in.
 *
 * The reason this is per-region and not per-page: one slow region must not
 * hold the rest of the screen. A dashboard with six widgets and one slow query
 * should show five of them.
 *
 * While loading it carries `aria-busy`, so the wait is announced and not only
 * drawn — nothing in this repo set that before. Nothing here moves focus:
 * a skeleton resolving must not drop the keyboard back to the top of the page.
 */
export const Section = React.forwardRef<HTMLElement, SectionProps>(function Section(
  {
    status,
    skeleton,
    errorMessage,
    requestId,
    onRetry,
    retryAt,
    empty,
    partial,
    children,
    className,
    ...props
  },
  ref,
) {
  const t = useTranslations("feedback");
  const busy = status === "loading";
  // The skeleton obeys the same thresholds as everything else: a region that
  // resolves in 40 ms should never have flickered.
  const showSkeleton = useDelayedFlag(busy);

  /**
   * Whether the skeleton was on screen during this load, and so whether what
   * replaces it fades in. A skeleton that was shown and then vanishes
   * in one frame is a flash; one that never appeared — a load under the
   * 200ms threshold — has nothing to fade from, and fading the content in
   * anyway would make a fast panel look slow. Derived during render, the
   * guarded form, because an effect would paint the content once at full
   * opacity before starting the fade.
   */
  const [load, setLoad] = React.useState({ skeletonSeen: false, reveal: false });
  if (busy && showSkeleton && !load.skeletonSeen) setLoad({ skeletonSeen: true, reveal: false });
  if (busy && load.reveal) setLoad({ skeletonSeen: load.skeletonSeen, reveal: false });
  if (!busy && load.skeletonSeen) setLoad({ skeletonSeen: false, reveal: true });

  return (
    <section
      ref={ref}
      aria-busy={busy || undefined}
      {...props}
      // On the section rather than a wrapper, so the children are never
      // re-parented: a wrapper that came and went would remount them. The
      // class stays after the fade has run, which is inert, and goes when the
      // next load starts, so the next reveal runs it again.
      className={cn("relative", load.reveal && "animate-reveal", className)}
    >
      {status === "loading" && (showSkeleton ? (skeleton ?? <DefaultSkeleton />) : null)}

      {status === "error" && (
        <ErrorState
          message={errorMessage}
          requestId={requestId}
          retryAt={retryAt}
          onRetry={onRetry}
        />
      )}

      {status === "empty" && renderEmpty(empty, t)}
      {status === "partial" && partial}
      {status === "ready" && children}
    </section>
  );
});

/**
 * The one place `Section` will not invent an answer for the caller.
 *
 * `ux`: an empty list is a place to put the button that fills it. A generic
 * "Nothing here yet" is not that button, and a component that supplies one
 * teaches every screen it is enough.
 */
function renderEmpty(empty: React.ReactNode, t: (key: string) => string): React.ReactNode {
  if (empty) return empty;
  if (process.env.NODE_ENV !== "production") {
    throw new Error(
      '<Section status="empty"> needs an `empty` node carrying the next action. ' +
        "See EmptyState in @/components/ui/empty-state.",
    );
  }
  return <p className="text-theme-sm text-foreground-subtle py-8 text-center">{t("empty")}</p>;
}

function DefaultSkeleton() {
  return (
    <div className="flex items-center gap-3">
      <Spinner size="sm" className="text-foreground-subtle" />
      <span className="text-theme-sm text-foreground-subtle">…</span>
    </div>
  );
}
