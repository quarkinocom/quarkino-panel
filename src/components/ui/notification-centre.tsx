"use client";

import { Bell, X } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import dynamic from "next/dynamic";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Popover, PopoverClose, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { SkeletonText } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";
import { EMPTY_INBOX, withRead, type NotificationInbox } from "@/lib/notifications/types";

/**
 * The inbox behind the bell, loaded when it first opens. The bell and its
 * count are on every page from the first paint; the list, its filter and its
 * rows are drawn by nobody until then.
 */
const NotificationPanel = dynamic(() => import("./notification-panel"), {
  ssr: false,
  // The rows' own placeholder, so the panel has a body the moment it opens.
  loading: () => (
    <div className="flex flex-col gap-4 p-2">
      {[0, 1, 2].map((row) => (
        <SkeletonText key={row} lines={2} />
      ))}
    </div>
  ),
});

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

        <NotificationPanel
          inbox={inbox}
          state={query.isPending ? "pending" : query.isError ? "error" : "success"}
          onRetry={() => void query.refetch()}
          filter={filter}
          onFilter={setFilter}
          onMarkRead={(ids) => markRead.mutate(ids)}
          allHref={allHref}
          onFollow={() => setOpen(false)}
        />
      </PopoverContent>
    </Popover>
  );
}
