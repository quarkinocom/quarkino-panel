"use client";

import { useTranslations } from "next-intl";
import * as React from "react";

import { Heading } from "@/components/ui/heading-level";
import { ICON_HALO } from "@/components/ui/icon-halo";
import { useCountdown } from "@/hooks/useNow";
import { cn } from "@/lib/cn";

/**
 * The three refusals a screen has to be able to draw, kept apart.
 *
 * They arrive as three different statuses and they mean three different
 * things, so collapsing them into one "something went wrong" throws away the
 * only part the operator can act on:
 *
 * - **error** — the request failed and might not next time. Retry belongs here.
 * - **not-found** — the record is not there. Retrying fetches the same absence.
 * - **forbidden** — the server refused this account. Retrying asks the same
 *   question and gets the same answer; what is needed is a different account
 *   or a capability grant, neither of which is a button on this screen.
 * - **run-elsewhere** — shared by every organisation and run from the
 *   instance's own. The operator may well do it, from there.
 */
export type ErrorStateKind = "error" | "not-found" | "forbidden" | "switched-off" | "run-elsewhere";

interface ErrorStateBase extends Omit<React.ComponentPropsWithoutRef<"div">, "title"> {
  /** Overrides the default wording for the kind. */
  title?: React.ReactNode;
  /**
   * The title's heading level. Defaults to the level where the state sits
   * (`heading-level.ts`); `EmptyState` records why it is a heading. A
   * state that *is* the page — `RouteError` — passes 1.
   */
  level?: number;
  /**
   * The **normalised** `AppError.message`, never a raw exception. The adapter
   * has already stripped any `debug` stack trace by the time a message
   * reaches here; putting an unnormalised error in this prop puts it back.
   */
  message?: React.ReactNode;
  /** Shown when the backend sent one, so the user can quote it to support. */
  requestId?: string;
  /** A way onward that is not a retry — back to the list, sign in as someone else. */
  action?: React.ReactNode;
}

/**
 * `onRetry` is a type error on the two kinds that cannot be retried.
 *
 * A retry button that provably cannot change the outcome is worse than no
 * button: it teaches an operator that pressing things in this panel does
 * nothing, and they carry that lesson to the buttons that do work.
 */
export type ErrorStateProps = ErrorStateBase &
  (
    | {
        kind?: "error";
        onRetry?: () => void;
        /** When the server asked to be asked again, in epoch milliseconds. */
        retryAt?: number;
      }
    | { kind: Exclude<ErrorStateKind, "error">; onRetry?: never; retryAt?: never }
  );

/**
 * A refusal, rendered so the operator knows which of the three it is.
 *
 * Only the generic error takes `role="alert"`. A 404 or a 403 *is* the page —
 * it is announced by the heading and the reading order like any other content,
 * and an alert role would interrupt a screen-reader user to tell them about
 * the thing they just navigated to.
 *
 * `security-review` note on the 403/404 split: which one arrives is the
 * server's decision, not this component's. Rendering them differently does not
 * leak anything the response did not already say.
 */
export const ErrorState = React.forwardRef<HTMLDivElement, ErrorStateProps>(function ErrorState(
  {
    kind = "error",
    title,
    message,
    requestId,
    onRetry,
    retryAt,
    action,
    level,
    className,
    ...props
  },
  ref,
) {
  const t = useTranslations("feedback");
  const left = useCountdown(retryAt ?? null) ?? 0;
  const waiting = left > 0;

  const defaults = {
    error: { title: t("error-title"), body: undefined },
    "not-found": { title: t("not-found-title"), body: t("not-found-body") },
    forbidden: { title: t("forbidden-title"), body: t("forbidden-body") },
    "switched-off": { title: t("switched-off-title"), body: t("switched-off-body") },
    "run-elsewhere": { title: t("run-elsewhere-title"), body: t("run-elsewhere-body") },
  } as const;

  // The server's message for a switched-off part is a bare "not found", which
  // is the opposite of what the operator should conclude; the kind says more.
  const body = kind === "switched-off" ? defaults[kind].body : (message ?? defaults[kind].body);
  const tone =
    kind === "forbidden"
      ? { box: "border-warning/40 bg-warning-subtle", halo: "text-warning-strong bg-warning/10" }
      : kind === "switched-off" || kind === "run-elsewhere"
        ? { box: "border-border bg-surface-sunken", halo: "text-foreground-muted bg-surface" }
        : { box: "border-danger/40 bg-danger-subtle", halo: "text-danger-strong bg-danger/10" };

  return (
    <div
      ref={ref}
      role={kind === "error" ? "alert" : undefined}
      {...props}
      className={cn(
        // `panel`, not `surface`: this box is never the outermost one. It
        // stands inside a card, a section, a popover or the notification
        // panel, which is exactly what `Alert` is — and five boxes moved
        // of this shape to `panel` on that argument. Measured before it was
        // changed: at `surface` it drew a 12px corner 12 to 16px inside
        // another 12px corner in `Popover`, `NotificationCentre` and `Card`.
        "rounded-panel flex flex-col items-center gap-3 border px-6 py-10 text-center",
        tone.box,
        className,
      )}
    >
      <span className={cn(ICON_HALO, "h-12 w-12", tone.halo)}>
        <KindGlyph kind={kind} />
      </span>

      <Heading level={level} className="text-theme-xl text-foreground font-medium">
        {title ?? defaults[kind].title}
      </Heading>
      {body && (
        <p className="text-theme-sm text-foreground-muted leading-prose max-w-sm text-balance">
          {body}
        </p>
      )}

      {requestId && (
        <p className="text-theme-xs text-foreground-subtle">
          {t("request-id")}{" "}
          {/* A correlation id is a Latin identifier however Persian the panel
              is around it, and it is going to be read out or pasted into a
              support thread — so it is isolated from the surrounding run. */}
          <span dir="ltr" className="font-mono" style={{ unicodeBidi: "isolate" }}>
            {requestId}
          </span>
        </p>
      )}

      {(onRetry || action) && (
        <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              disabled={waiting}
              className="border-border-strong bg-surface text-theme-sm text-foreground-muted hover:text-foreground focus-visible:outline-ring rounded-control border px-4 py-2 font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50"
            >
              {waiting ? t("retry-in", { seconds: left }) : t("retry")}
            </button>
          )}
          {action}
        </div>
      )}
    </div>
  );
});

/**
 * Three shapes, not one shape in three colours.
 *
 * `a11y-rtl`: never signal state by colour alone. The heading already carries
 * the meaning in words, so these are hidden from assistive technology — but a
 * sighted operator scanning past should be able to tell a refusal from a
 * failure without reading, and identical glyphs in slightly different reds
 * cannot do that.
 */
function KindGlyph({ kind }: { kind: ErrorStateKind }) {
  const shared = {
    className: "h-6 w-6",
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.5,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    "aria-hidden": true,
  } as const;

  if (kind === "forbidden") {
    // A closed padlock: refused, not broken.
    return (
      <svg {...shared}>
        <rect x="4" y="10" width="16" height="10" rx="2" />
        <path d="M8 10V7a4 4 0 0 1 8 0v3" />
      </svg>
    );
  }
  if (kind === "run-elsewhere") {
    // A building: another organisation's, not a locked door.
    return (
      <svg {...shared}>
        <path d="M5 20V5a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v15M15 10h3a1 1 0 0 1 1 1v9M3 20h18" />
        <path d="M9 8h2M9 12h2M9 16h2" />
      </svg>
    );
  }
  if (kind === "switched-off") {
    // A power switch: off on purpose, not broken.
    return (
      <svg {...shared}>
        <path d="M12 3v8" />
        <path d="M6.3 6.8a8 8 0 1 0 11.4 0" />
      </svg>
    );
  }
  if (kind === "not-found") {
    // A search that came back with nothing.
    return (
      <svg {...shared}>
        <circle cx="11" cy="11" r="6" />
        <path d="m20 20-4.5-4.5" />
      </svg>
    );
  }
  // Something went wrong: the conventional warning triangle.
  return (
    <svg {...shared}>
      <path d="M10.3 4.2 2.6 17.5A2 2 0 0 0 4.3 20.5h15.4a2 2 0 0 0 1.7-3L13.7 4.2a2 2 0 0 0-3.4 0Z" />
      <path d="M12 9.5v4" />
      <path d="M12 17h.01" />
    </svg>
  );
}
