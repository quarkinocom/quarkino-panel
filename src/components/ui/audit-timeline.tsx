"use client";

import { useTranslations } from "next-intl";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { DiffViewer } from "@/components/ui/diff-viewer";
import { EmptyState } from "@/components/ui/empty-state";
import { RelativeTime } from "@/components/ui/relative-time";
import { Skeleton } from "@/components/ui/skeleton";
import { scrollRegionWhen } from "@/components/ui/scroll-region";
import { cn } from "@/lib/cn";
import type { AuditActor, AuditEvent } from "@/lib/audit/types";

/**
 * Past this, rows are windowed rather than all mounted.
 *
 * The same threshold `DataTable` uses, and for the same reason: a history is
 * the surface most likely to be long, and an audit trail nobody can scroll is
 * an audit trail nobody reads.
 */
const VIRTUALISE_ABOVE = 100;
/**
 * The height a row is assumed to have until it has been measured.
 *
 * Only a seed. Audit rows are **not** uniform — one with a reason and two
 * diffs measured 307px beside 68px for a bare audit-log line — so a single
 * height for all of them is not an approximation, it is wrong. Scrolled to the
 * bottom, a uniform-height window left 1,054px of blank space below the last
 * row and put the first mounted row 2,136px above the viewport. Every offset
 * below comes from a measurement instead.
 */
const ESTIMATED_ROW_PX = 120;
/** Rows drawn beyond the viewport, so scrolling does not reach blank space. */
const OVERSCAN = 6;

export interface AuditTimelineProps extends React.ComponentPropsWithoutRef<"div"> {
  /** Already normalised. The shell never learns which backend answered. */
  events: readonly AuditEvent[];
  loading?: boolean;
  /**
   * More to fetch.
   *
   * Pagination belongs to the caller, not here: Quarkino's history takes
   * `page` / `pageSize`, and a keyset-paginated log takes neither. Those cannot be one prop, so the timeline owns
   * the half that is genuinely its own — windowing a long list — and asks for
   * more through a callback.
   */
  onLoadMore?: () => void;
  loadingMore?: boolean;
  /** Height of the scrolling window once virtualisation is on. */
  height?: number;
}

/**
 * Who changed what, when, and from what to what.
 *
 * A shell over normalised events, which is the load-bearing decision: Quarkino
 * has **two** audit surfaces answering different questions — an audit log with
 * no values in it, and a per-record history with values per field. One component
 * renders both because neither reaches it in its own shape.
 *
 * An event with no changes renders as a line rather than an empty diff. That
 * is not a degraded case: it is what an audit-log row *is*.
 */
export function AuditTimeline({
  events,
  loading,
  onLoadMore,
  loadingMore,
  height = 520,
  className,
  ...props
}: AuditTimelineProps) {
  const t = useTranslations("audit");

  const virtualise = events.length > VIRTUALISE_ABOVE;
  const [scrollTop, setScrollTop] = React.useState(0);

  /**
   * One measured height per row, and the running offsets built from them.
   *
   * A list of rows that differ by 4× cannot be windowed off an average. The
   * heights start as an estimate, are replaced by what the browser actually
   * laid out, and every offset — where the window starts, how tall the
   * scrolling area is — is a prefix sum of them.
   */
  const [heights, setHeights] = React.useState<number[]>([]);

  const offsets = React.useMemo(() => {
    const result = [0];
    let running = 0;
    for (let i = 0; i < events.length; i += 1) {
      running += heights[i] || ESTIMATED_ROW_PX;
      result.push(running);
    }
    return result;
  }, [events.length, heights]);

  const totalHeight = offsets[events.length] ?? 0;

  /** First row whose bottom is past the scroll position. */
  const indexAt = React.useCallback(
    (offset: number) => {
      let low = 0;
      let high = events.length - 1;
      while (low < high) {
        const mid = (low + high) >> 1;
        // `mid + 1` is at most `high`, so the bottom is always there; the
        // check only narrows the type, and a missing bottom would read as
        // "not past it" exactly as the bare comparison did.
        const bottom = offsets[mid + 1];
        if (bottom !== undefined && bottom <= offset) low = mid + 1;
        else high = mid;
      }
      return low;
    },
    [events.length, offsets],
  );

  const start = virtualise ? Math.max(0, indexAt(scrollTop) - OVERSCAN) : 0;
  const end = virtualise
    ? Math.min(events.length, indexAt(scrollTop + height) + 1 + OVERSCAN)
    : events.length;
  const window = virtualise ? events.slice(start, end) : events;

  /**
   * What the browser actually laid out, written back.
   *
   * Through a `ResizeObserver` rather than an effect that measures and calls
   * `setState`. The layout is an external system and this is a subscription to
   * it, which is both what the lint rule asks for and the more correct answer:
   * a row whose height changes later — a long value wrapping at a narrower
   * width, a font finishing loading — corrects itself, where a one-shot
   * measurement would leave the offsets stale for the rest of the session.
   *
   * The updater returns the previous array untouched when nothing moved, so a
   * settled list stops re-rendering instead of measuring itself forever.
   */
  const rowIndex = React.useRef(new Map<Element, number>());
  const observer = React.useRef<ResizeObserver | null>(null);

  const observeRow = React.useCallback(
    (index: number) => (node: HTMLLIElement | null) => {
      if (typeof ResizeObserver === "undefined") return;
      observer.current ??= new ResizeObserver((entries) => {
        setHeights((previous) => {
          const next = [...previous];
          let changed = false;
          for (const entry of entries) {
            const at = rowIndex.current.get(entry.target);
            if (at === undefined) continue;
            const measured = entry.borderBoxSize?.[0]?.blockSize ?? entry.contentRect.height;
            if (measured > 0 && Math.abs((next[at] || 0) - measured) > 1) {
              next[at] = measured;
              changed = true;
            }
          }
          return changed ? next : previous;
        });
      });

      if (node) {
        rowIndex.current.set(node, index);
        observer.current.observe(node);
        return () => {
          observer.current?.unobserve(node);
          rowIndex.current.delete(node);
        };
      }
    },
    [],
  );

  React.useEffect(() => () => observer.current?.disconnect(), []);

  if (loading) {
    return (
      <div {...props} className={cn("flex flex-col gap-6", className)}>
        {[0, 1, 2].map((row) => (
          <div key={row} className="flex gap-3">
            <Skeleton className="rounded-control h-8 w-8 shrink-0" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-1/3" />
              <Skeleton className="h-3 w-2/3" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (events.length === 0) {
    return (
      <EmptyState
        title={t("empty-title")}
        description={t("empty-body")}
        // Nothing to create here: a history is written by the system. Required
        // so that passing nothing is a decision rather than an omission.
        action={null}
        className={className}
      />
    );
  }

  return (
    <div {...props} className={cn("flex flex-col gap-3", className)}>
      <div
        onScroll={virtualise ? (event) => setScrollTop(event.currentTarget.scrollTop) : undefined}
        // Focusable only while it actually scrolls: a tab stop on a region
        // that fits its content is a stop that does nothing, and the windowed
        // list is the only version a keyboard user cannot otherwise reach the
        // end of. A stop is a named region, so it says what it is.
        {...scrollRegionWhen(virtualise, t("history"))}
        className={virtualise ? "focus-visible:outline-ring focus-visible:outline-2" : undefined}
        style={virtualise ? { height, overflowY: "auto" } : undefined}
      >
        <div style={virtualise ? { height: totalHeight, position: "relative" } : undefined}>
          <ol
            style={
              virtualise
                ? {
                    position: "absolute",
                    insetInlineStart: 0,
                    insetInlineEnd: 0,
                    // The measured offset of the first drawn row, not an
                    // index times an average.
                    transform: `translateY(${offsets[start]}px)`,
                  }
                : undefined
            }
          >
            {window.map((event, index) => (
              <AuditRow
                key={event.id}
                ref={observeRow(start + index)}
                event={event}
                last={start + index === events.length - 1}
              />
            ))}
          </ol>
        </div>
      </div>

      {onLoadMore && (
        <Button
          variant="outline"
          onClick={onLoadMore}
          loading={loadingMore}
          className="self-center"
        >
          {t("load-more")}
        </Button>
      )}
    </div>
  );
}

const AuditRow = React.forwardRef<HTMLLIElement, { event: AuditEvent; last: boolean }>(
  function AuditRow({ event, last }, ref) {
    const t = useTranslations("audit");

    return (
      <li ref={ref} className="flex gap-3">
        {/* The rail is decoration; the list is the structure. A screen reader
            hears an ordered list of events, not a description of a line. */}
        <div aria-hidden="true" className="flex flex-col items-center">
          <span className="bg-primary-subtle border-primary mt-1.5 h-3 w-3 shrink-0 rounded-full border-2" />
          {!last && <span className="bg-border w-px flex-1" />}
        </div>

        <div className="flex-1 pb-6">
          <p className="text-theme-sm text-foreground">
            <Actor actor={event.actor} />
            {event.impersonator && (
              // Both people, always. A timeline that shows only the
              // impersonated account attributes to them something they did not
              // do, which is the one thing an audit trail exists to prevent.
              <>
                {" "}
                <span className="text-foreground-muted">
                  {t("via")} <Actor actor={event.impersonator} />
                </span>
              </>
            )}{" "}
            <span className="text-foreground-muted">
              {/* The server's own key, looked up. Shown verbatim where there is
                  no translation: a raw action key is better than a wrong
                  sentence about it. */}
              {t.has(`action.${event.action}`) ? t(`action.${event.action}`) : event.action}
            </span>
          </p>

          {/* Relative to read at a glance, absolute on hover and in the
              accessible title, because "3 days ago" is not a thing anybody can
              quote back to support — and through `RelativeTime` rather than
              hand-written, because the four lines this used to be read the
              clock *during render*, which is a hydration mismatch on the
              server and a reading that never moves again in the browser. */}
          <RelativeTime
            value={event.at}
            precision="day"
            className="text-theme-xs text-foreground-subtle"
          />

          {event.reason && (
            // Prominent on purpose. Requiring a reason and then burying it is
            // the failure mode this criterion exists to prevent.
            <p className="border-primary bg-surface-raised text-theme-sm text-foreground-muted rounded-e-panel mt-2 border-s-2 px-3 py-2">
              <span className="sr-only">{t("reason")}: </span>
              <span dir="auto">{event.reason}</span>
            </p>
          )}

          {event.changes.length > 0 && (
            <div className="border-border rounded-panel mt-2 flex flex-col gap-3 border p-3">
              {event.changes.map((change) => (
                <DiffViewer key={change.field} change={change} />
              ))}
            </div>
          )}
        </div>
      </li>
    );
  },
);

/** A name, or the wording this panel uses for an account that is gone. */
function Actor({ actor }: { actor: AuditActor | null }) {
  const t = useTranslations("audit");
  if (!actor) return <span className="font-medium">{t("actor-system")}</span>;
  if (actor.deleted) {
    // The spec says to localise this rather than print what the server sent —
    // a tombstone spelled server-side arrives in one language and sits in a
    // panel running in another.
    return <span className="font-medium italic">{t("actor-deleted")}</span>;
  }
  return (
    <span dir="auto" className="font-medium">
      {actor.name}
    </span>
  );
}
