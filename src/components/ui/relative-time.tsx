"use client";

import { useLocale } from "next-intl";
import * as React from "react";

import { MissingValue } from "@/components/ui/missing-value";
import { CLOCK_INTERVAL_MS, useNow } from "@/hooks/useNow";
import { cn } from "@/lib/cn";
import { formatDate, formatDateTime, formatRelativeTime } from "@/lib/format";

/**
 * A moment, or the absence of one and what that absence means.
 *
 * The union rather than two loose props, following `Avatar`'s presence dot for
 * the same reason: a caller whose value can be `null` is a caller who has to
 * say which absence it is, and forgetting is a **type error** rather than a
 * review comment nobody makes. A caller whose value is always there passes
 * nothing extra and is not asked to invent a word for a case they do not have.
 */
export type RelativeTimeValue =
  | { value: string | number | Date; absent?: string }
  | { value: string | number | Date | null | undefined; absent: string };

export type RelativeTimeProps = Omit<
  React.ComponentPropsWithoutRef<"time">,
  "children" | "dateTime"
> &
  RelativeTimeValue & {
    /**
     * Read the distance from this instant instead of from the clock.
     *
     * Two callers need it and both are about determinism rather than about
     * time. A **fixture** has a fixed instant and wants a fixed reading, or the
     * committed screenshot says "5 days ago" today and the page says "6 days
     * ago" tomorrow. And a **server-rendered** page can pass its own instant
     * down so both sides compute the same string — see `useNow` for why the
     * default cannot.
     *
     * For a caller that renders a *component* which renders a time rather than
     * the time itself — a timeline, an inbox, a dashboard card — the same
     * instant goes in through `ClockProvider` instead, so three components do
     * not each grow a `now` prop whose only consumer is the catalogue. This
     * prop wins over the provider, the way a `dir` attribute wins over
     * `DirectionProvider`.
     */
    now?: number;
    /** How much of the exact value the title carries. `day` omits the time of day. */
    precision?: "day" | "minute";
  };

/**
 * A moment, read as a distance, with the exact value still available.
 *
 * `AuditTimeline` and `NotificationCentre` had each written this by hand, the
 * same four lines with the same `title`, and a list screen was about to be the
 * third. The pattern itself is right and both were following it: *"3 days ago"
 * is not a thing anybody can quote back to support*, so the relative reading is
 * on screen and the absolute one is in `title` and in the `dateTime`
 * attribute a machine reads.
 *
 * **What a hand-written copy gets wrong is the clock.** `formatRelativeTime`
 * defaults its `now` to `Date.now()`, evaluated during render — and `"use
 * client"` means *also* rendered on the server, not instead of it. For a value
 * days old the rounding grid is twelve hours and nothing ever shows; for one
 * seconds old the grid is one second, so the server's HTML and the browser's
 * first render disagree on nearly every request. So the distance is read from
 * {@link useNow}, which has no clock on the server and says so: with no clock
 * the component renders the **exact** value, which is true without one, and
 * refines to the relative reading when the browser takes over.
 *
 * It also ticks. A panel is opened once and kept open all day, and a timestamp
 * computed at page load still says "2 minutes ago" six hours later.
 */
export const RelativeTime = React.forwardRef<HTMLTimeElement, RelativeTimeProps>(
  function RelativeTime({ value, absent, now, precision = "minute", className, ...props }, ref) {
    const locale = useLocale();
    const clock = useNow();

    if (value === null || value === undefined) {
      // The union above is what guarantees a reason is here. The fallback is
      // for a caller reaching this from untyped JavaScript, and an empty string
      // is the honest outcome — a wrong word would be worse than none.
      return <MissingValue reason={absent ?? ""} className={className} />;
    }

    const date = value instanceof Date ? value : new Date(value);
    const iso = date.toISOString();
    const exact =
      precision === "day"
        ? formatDate(date, { locale, style: "long" })
        : formatDateTime(date, { locale });

    // `now` beats the clock, and no clock at all falls back to the exact value.
    // Not a placeholder and not a skeleton: the exact moment is the truth the
    // relative reading is derived from, so a reader who sees it before
    // hydration has been told something true rather than something provisional.
    //
    // A value ahead of the shared clock by less than one tick was made *after*
    // the tick, not scheduled for later: the clock only advances every
    // `CLOCK_INTERVAL_MS`, so a verdict that has just arrived would otherwise
    // read "in 4 seconds". It reads as now. A caller's own `now` is taken as
    // meant, and a time genuinely ahead reads as ahead.
    const ahead = now === undefined && clock !== null ? date.getTime() - clock : 0;
    const at =
      now ?? (clock !== null && ahead > 0 && ahead < CLOCK_INTERVAL_MS ? date.getTime() : clock);
    const shown = at === null ? exact : formatRelativeTime(date, { locale, now: at });

    return (
      <time
        ref={ref}
        dateTime={iso}
        title={exact}
        {...props}
        className={cn("whitespace-nowrap", className)}
      >
        {shown}
      </time>
    );
  },
);

export default RelativeTime;
