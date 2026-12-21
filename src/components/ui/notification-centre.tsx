"use client";

import { Bell, X } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Popover, PopoverClose, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { RelativeTime } from "@/components/ui/relative-time";
import { SkeletonText } from "@/components/ui/skeleton";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useNow } from "@/hooks/useNow";
import { fromIsoDay, toIsoDay } from "@/lib/calendar";
import { cn } from "@/lib/cn";
import { formatDate, formatNumber, formatRelativeUnit, isoDayIn } from "@/lib/format";
import {
  EMPTY_INBOX,
  groupByDay,
  withRead,
  type NotificationInbox,
} from "@/lib/notifications/types";

/**
 * Where an operator's notifications come from, and how they are marked read.
 *
 * A seam, and the reason is not testing. **Not every backend has an inbox**, and an
 * operator on one without has nothing to receive. So a fork either has this or does not, and the one that does not
 * renders no bell at all.
 *
 * `markRead(ids?)` is one call with or without a field, because
 * `POST /me/notifications/read` takes `{ ids?: string[] }` and omitting `ids`
 * means all of them. "Individually and all" is not two endpoints.
 */
export interface NotificationSource {
  /** `signal` so an unmount or a superseded refetch actually cancels. */
  list: (signal?: AbortSignal) => Promise<NotificationInbox>;
  markRead: (ids?: readonly string[]) => Promise<void>;
}

/** Rendered at once. The endpoint has no page parameter, so this is the cap. */
const VISIBLE_LIMIT = 20;

/**
 * One cache entry per scope.
 *
 * Sharing is the point in a panel: the bell in the header and anything else
 * reading the same inbox must not disagree about the count. It is emphatically
 * *not* the point where two centres have different sources — the catalogue
 * renders five side by side, and with one key they all showed the header's
 * inbox, the first mount winning and the other four silently rendering
 * somebody else's data. Found by opening the catalogue page; every state
 * looked identical because every state *was* identical.
 */
const notificationsKey = (scope: string) => ["notifications", scope] as const;

export interface NotificationCentreProps {
  /** Absent on a fork whose backend has no inbox. Then nothing renders. */
  source?: NotificationSource;
  /** Where "view all" goes, where a fork has such a screen. */
  allHref?: string;
  /**
   * Which inbox this is. Two centres with the same scope share one cache entry
   * and therefore one count, which is what a panel wants and what a page
   * showing two different inboxes does not.
   */
  scope?: string;
  /**
   * A word under the bell, for a trigger that is one tab of a bar. The count
   * then sits on the bell rather than on the tab's corner.
   */
  caption?: string;
  className?: string;
}

/**
 * The bell, and what is behind it.
 *
 * Three things this is careful about, each of which was a defect in what it
 * replaces:
 *
 * - **The badge is a count, not a dot.** `operator-experience` calls a badge
 *   that is not a number noise, and the previous one was a boolean nobody
 *   counted — it lit up on arrival and cleared on open whether or not anything
 *   had been read. The number is the **server's**, because a count derived
 *   from a capped list is wrong by however much the cap hid.
 * - **Arrivals are announced, not thrust at you.** A polite live region says
 *   how many are new. Focus does not move: an operator typing into a form
 *   should not lose their place because something happened elsewhere.
 * - **No bell where there is no inbox.** Not an empty panel behind a bell that
 *   never fills — that teaches an operator to stop looking at bells.
 */
export function NotificationCentre({
  source,
  allHref,
  scope = "me",
  caption,
  className,
}: NotificationCentreProps) {
  const t = useTranslations("notifications");
  const locale = useLocale();

  const [open, setOpen] = React.useState(false);
  // All or unread only. Per opening of the page rather than persisted:
  // it is a way of looking, not a preference.
  const [filter, setFilter] = React.useState<"all" | "unread">("all");
  const now = useNow();
  const client = useQueryClient();
  const queryKey = React.useMemo(() => notificationsKey(scope), [scope]);

  /**
   * Through TanStack, not through an effect that fetches into state.
   *
   * `data-layer` argued every default in the query client already — 60s stale,
   * refetch on focus, no retry on a refusal — and a component that fetches by
   * hand opts out of all of them. Refetch-on-focus is the one that matters
   * here: coming back to the tab is exactly when an operator wants to know
   * what happened while they were elsewhere.
   *
   * `enabled` rather than an early return, because hooks cannot be conditional
   * and a fork with no inbox must still render this component.
   */
  const query = useQuery<NotificationInbox>({
    queryKey,
    queryFn: ({ signal }) => source!.list(signal),
    enabled: !!source,
  });

  const inbox = query.data ?? EMPTY_INBOX;

  const markRead = useMutation({
    mutationFn: (ids?: readonly string[]) => source!.markRead(ids),
    // Applied before the request lands: marking read is the operator's own
    // action and should not wait on a round trip to look like it happened.
    onMutate: async (ids) => {
      await client.cancelQueries({ queryKey });
      const previous = client.getQueryData<NotificationInbox>(queryKey);
      if (previous) client.setQueryData(queryKey, withRead(previous, ids));
      return { previous };
    },
    // Put it back. A count that silently stays wrong is worse than one that
    // visibly did not change.
    onError: (_error, _ids, context) => {
      if (context?.previous) client.setQueryData(queryKey, context.previous);
    },
    onSettled: () => client.invalidateQueries({ queryKey }),
  });
  const headingId = React.useId();

  /**
   * The badge pops when the server's count **rises** — the one change
   * worth drawing the eye to while the bell is on screen. Never on the first
   * answer: arriving is not rising, and every page load would pop. The count
   * last seen is kept by the derived-state form this repo's lint allows, and
   * each rise re-keys the badge so its keyframe plays again; the global
   * reduced-motion block collapses it.
   */
  const [seen, setSeen] = React.useState<number | null>(null);
  const [pops, setPops] = React.useState(0);
  if (query.data && query.data.unread !== seen) {
    if (seen !== null && query.data.unread > seen) setPops(pops + 1);
    setSeen(query.data.unread);
  }

  // AC 6, and it is a fork rather than an edge case.
  if (!source) return null;

  const shown = filter === "unread" ? inbox.items.filter((item) => !item.read) : inbox.items;
  const visible = shown.slice(0, VISIBLE_LIMIT);
  const hidden = shown.length - visible.length;
  const { days, undated } = groupByDay(visible);

  // Today and yesterday by name, in the zone the groups are cut in, and
  // in the platform's words — `numeric: "auto"` is what makes `-1 day` say
  // *yesterday* and `دیروز`. Older days keep the date, and before the clock is
  // known (the server's render) every day does.
  const today = now === null ? null : isoDayIn(now);
  const yesterday = today === null ? null : toIsoDay(new Date(fromIsoDay(today).getTime() - DAY));
  const dayHeading = (date: Date) => {
    const iso = isoDayIn(date);
    if (iso === today) return sentenceStart(formatRelativeUnit(0, "day", { locale }), locale);
    if (iso === yesterday) return sentenceStart(formatRelativeUnit(-1, "day", { locale }), locale);
    return formatDate(date, { locale, style: "medium" });
  };

  const name = inbox.unread > 0 ? t("label-unread", { count: inbox.unread }) : t("label");

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        // The count is in the name, not only in the dot. A screen reader hears
        // "Notifications, 3 unread" rather than "Notifications" and a coloured
        // circle it cannot see.
        // With a caption the same words are inside instead: an `aria-label`
        // over drawn text has to repeat all of it, the badge's digits included.
        aria-label={caption ? undefined : name}
        className={cn(
          "text-foreground-muted hover:bg-surface-raised focus-visible:outline-ring rounded-control relative flex h-11 w-11 items-center justify-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2",
          className,
        )}
      >
        <span className={cn("relative flex", caption && "my-1")}>
          {inbox.unread > 0 && (
            <span
              aria-hidden="true"
              /* A capsule, not a `control`. The role table puts "a dot,
                 whose whole content is its roundness" in the column where round
                 is the identity, and this is that dot with a number in it: at
                 one digit it is a circle and at two it is a capsule, and it is
                 a marker on an icon rather than a chip beside a button. It read
                 as a 20x18 rounded square at `rounded-control`. */
              key={pops}
              className={cn(
                "bg-danger text-theme-xs text-on-danger absolute -end-2.5 -top-2.5 flex min-w-5 items-center justify-center rounded-full px-1 tabular-nums",
                pops > 0 && "animate-badge-pop",
              )}
            >
              {/* Capped in display, never in meaning: the accessible name above
                  still carries the real number. */}
              {inbox.unread > 99 ? t("many") : formatNumber(inbox.unread, { locale })}
            </span>
          )}
          <Bell aria-hidden="true" className="size-5" />
        </span>
        {caption && (
          <>
            <span aria-hidden="true">{caption}</span>
            <span className="sr-only">{name}</span>
          </>
        )}
      </PopoverTrigger>

      {/* Announced politely and without moving focus: something happening
          elsewhere must not take an operator out of the field they are typing
          in. Outside the popover, so it is read whether or not it is open. */}
      <span aria-live="polite" className="sr-only">
        {inbox.unread > 0 ? t("announce", { count: inbox.unread }) : ""}
      </span>

      <PopoverContent
        align="end"
        // Named by its own heading: the bell is on every admin route,
        // and its panel was announced as bare "dialog" on all of them.
        aria-labelledby={headingId}
        className="border-border bg-surface rounded-surface flex max-h-120 w-87.5 flex-col border p-3 sm:w-90"
      >
        <div className="border-border mb-3 flex items-center justify-between gap-2 border-b pb-3">
          <h2 id={headingId} className="text-theme-sm text-foreground font-semibold">
            {t("title")}
          </h2>
          <div className="flex items-center gap-1">
            {inbox.unread > 0 && (
              <Button variant="ghost" size="sm" onClick={() => markRead.mutate(undefined)}>
                {t("mark-all-read")}
              </Button>
            )}
            <PopoverClose
              aria-label={t("close")}
              className="text-foreground-subtle hover:text-foreground focus-visible:outline-ring rounded-item flex h-9 w-9 items-center justify-center transition-colors focus-visible:outline-2"
            >
              <X aria-hidden="true" className="size-5" />
            </PopoverClose>
          </div>
        </div>

        {/* All or unread, with the unread count on the switch itself so the
            number is there before anybody switches. Only once there is an
            inbox to filter: a switch over a spinner or an error is noise. */}
        {query.isSuccess && inbox.items.length > 0 && (
          <ToggleGroup
            type="single"
            variant="segmented"
            size="sm"
            slide
            value={filter}
            // A view switcher that always has a view: Radix lets a single
            // group be emptied by pressing the item that is on.
            onValueChange={(next) => next && setFilter(next as "all" | "unread")}
            aria-label={t("filter-label")}
            className="mb-3 self-start"
          >
            <ToggleGroupItem value="all">{t("filter-all")}</ToggleGroupItem>
            <ToggleGroupItem value="unread">
              {t("filter-unread", { count: inbox.unread })}
            </ToggleGroupItem>
          </ToggleGroup>
        )}

        {query.isPending ? (
          <div className="flex flex-col gap-4 p-2">
            {[0, 1, 2].map((row) => (
              <SkeletonText key={row} lines={2} />
            ))}
          </div>
        ) : query.isError ? (
          <div className="flex flex-col items-center gap-3 p-6 text-center">
            <p className="text-theme-sm text-foreground-muted">{t("error")}</p>
            <Button variant="outline" size="sm" onClick={() => void query.refetch()}>
              {t("retry")}
            </Button>
          </div>
        ) : visible.length === 0 && filter === "unread" && inbox.items.length > 0 ? (
          // Everything has been read — a different fact from an empty inbox,
          // and the switch above is still there to go back to all of it.
          <EmptyState
            level={3}
            title={t("unread-empty-title")}
            description={t("unread-empty-body")}
            action={null}
            className="p-6"
          />
        ) : visible.length === 0 ? (
          // Empty, and distinct from loading: this says the inbox is clear,
          // which is a fact rather than the absence of one.
          <EmptyState
            // Under the panel's own `h2`, beside the day groups' `h3`s.
            level={3}
            title={t("empty-title")}
            description={t("empty-body")}
            // The one empty state with no next step, and deliberately so: an
            // inbox is filled by the system, not by the reader. `action` is
            // required precisely so that passing nothing is a decision
            // somebody wrote down rather than an omission.
            action={null}
            className="p-6"
          />
        ) : (
          <div className="overflow-y-auto">
            {days.map((day) => (
              <section key={day.date.toISOString()}>
                <h3 className="text-theme-xs text-foreground-subtle px-2 py-2 font-semibold">
                  {/* Jalali for `fa` and Gregorian for `en`, and the component
                      does not know which — `format.ts` owns that. The day
                      itself stays on the element when the words are relative. */}
                  <time dateTime={isoDayIn(day.date)}>{dayHeading(day.date)}</time>
                </h3>
                <ul>
                  {day.items.map((item) => (
                    <NotificationRow
                      key={item.id}
                      item={item}
                      onOpen={() => markRead.mutate([item.id])}
                    />
                  ))}
                </ul>
              </section>
            ))}
            {undated.length > 0 && (
              <ul>
                {undated.map((item) => (
                  <NotificationRow
                    key={item.id}
                    item={item}
                    onOpen={() => markRead.mutate([item.id])}
                  />
                ))}
              </ul>
            )}
            {hidden > 0 && (
              // Said, not hidden. There is no page parameter on the endpoint,
              // so a "load more" would be a control with nothing to call.
              <p className="text-theme-xs text-foreground-subtle px-2 py-3 text-center">
                {t("more", { count: hidden })}
              </p>
            )}
          </div>
        )}

        {allHref && (
          <Link
            href={allHref}
            onClick={() => setOpen(false)}
            className="border-border text-theme-sm text-foreground-muted hover:bg-surface-raised hover:border-border-strong focus-visible:outline-ring rounded-control mt-3 flex min-h-11 items-center justify-center border transition-colors focus-visible:outline-2"
          >
            {t("view-all")}
          </Link>
        )}
      </PopoverContent>
    </Popover>
  );
}

const DAY = 86_400_000;

/**
 * `today` → `Today`. `Intl.RelativeTimeFormat` writes the word as it would sit
 * mid-sentence, and a heading starts one. Locale-aware, and a no-op for a
 * script with no case.
 */
function sentenceStart(value: string, locale: string): string {
  return value.charAt(0).toLocaleUpperCase(locale) + value.slice(1);
}

function NotificationRow({
  item,
  onOpen,
}: {
  item: { id: string; title: string; body?: string; at?: string; href?: string; read: boolean };
  onOpen: () => void;
}) {
  const t = useTranslations("notifications");

  const content = (
    <>
      <span className="flex items-start gap-2">
        {!item.read && (
          <span aria-hidden="true" className="bg-primary mt-1.5 h-2 w-2 shrink-0 rounded-full" />
        )}
        <span className="min-w-0 flex-1">
          <span className={cn("block", !item.read && "font-medium")}>{item.title}</span>
          {item.body && <span className="text-foreground-subtle mt-0.5 block">{item.body}</span>}
          {item.at && (
            // The exact moment, for anyone who needs it, on a relative
            // label that is easier to read at a glance — and both halves come
            // from `RelativeTime`, which reads the distance from the shared
            // clock rather than from `Date.now()` during render.
            <RelativeTime
              value={item.at}
              precision="day"
              className="text-foreground-subtle text-theme-xs mt-1 block"
            />
          )}
        </span>
      </span>
      {/* Unread is a dot *and* a word: colour alone is not a state. */}
      {!item.read && <span className="sr-only">{t("unread")}</span>}
    </>
  );

  const className =
    "text-theme-sm text-foreground-muted hover:bg-surface-raised focus-visible:outline-ring flex min-h-11 w-full flex-col rounded-item px-2 py-2.5 text-start transition-colors focus-visible:outline-2";

  return (
    <li>
      {item.href ? (
        <Link href={item.href} onClick={onOpen} className={className}>
          {content}
        </Link>
      ) : (
        // No link, so the row is a button that does the one thing it can: mark
        // itself read. A div with an onClick would be neither.
        <button type="button" onClick={onOpen} className={className}>
          {content}
        </button>
      )}
    </li>
  );
}
