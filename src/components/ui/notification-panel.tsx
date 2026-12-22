"use client";

import { X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PopoverClose } from "@/components/ui/popover";
import { RelativeTime } from "@/components/ui/relative-time";
import { SkeletonText } from "@/components/ui/skeleton";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useNow } from "@/hooks/useNow";
import { fromIsoDay, toIsoDay } from "@/lib/calendar";
import { cn } from "@/lib/cn";
import { formatDate, formatRelativeUnit, isoDayIn } from "@/lib/format";
import { groupByDay, type NotificationInbox } from "@/lib/notifications/types";

/** Rendered at once. The endpoint has no page parameter, so this is the cap. */
const VISIBLE_LIMIT = 20;

export interface NotificationPanelProps {
  inbox: NotificationInbox;
  /** Where the inbox's request stands. */
  state: "pending" | "error" | "success";
  onRetry: () => void;
  filter: "all" | "unread";
  onFilter: (filter: "all" | "unread") => void;
  /** Some by id, or every one when `ids` is absent. */
  onMarkRead: (ids?: readonly string[]) => void;
  headingId: string;
  allHref?: string;
  /** Following "view all", which closes the panel. */
  onFollow: () => void;
}

/**
 * What the bell opens: the inbox by day, its filter, and marking read.
 *
 * Loaded when the panel first opens. `NotificationCentre` keeps the bell, the
 * count and the request on every page, since the count is on screen from the
 * first paint; the list behind it is drawn by nobody until somebody opens it.
 */
export default function NotificationPanel({
  inbox,
  state,
  onRetry,
  filter,
  onFilter,
  onMarkRead,
  headingId,
  allHref,
  onFollow,
}: NotificationPanelProps) {
  const t = useTranslations("notifications");
  const locale = useLocale();
  const now = useNow();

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

  return (
    <>
      <div className="border-border mb-3 flex items-center justify-between gap-2 border-b pb-3">
        <h2 id={headingId} className="text-theme-sm text-foreground font-semibold">
          {t("title")}
        </h2>
        <div className="flex items-center gap-1">
          {inbox.unread > 0 && (
            <Button variant="ghost" size="sm" onClick={() => onMarkRead(undefined)}>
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
      {state === "success" && inbox.items.length > 0 && (
        <ToggleGroup
          type="single"
          variant="segmented"
          size="sm"
          slide
          value={filter}
          // A view switcher that always has a view: Radix lets a single
          // group be emptied by pressing the item that is on.
          onValueChange={(next) => next && onFilter(next as "all" | "unread")}
          aria-label={t("filter-label")}
          className="mb-3 self-start"
        >
          <ToggleGroupItem value="all">{t("filter-all")}</ToggleGroupItem>
          <ToggleGroupItem value="unread">
            {t("filter-unread", { count: inbox.unread })}
          </ToggleGroupItem>
        </ToggleGroup>
      )}

      {state === "pending" ? (
        <div className="flex flex-col gap-4 p-2">
          {[0, 1, 2].map((row) => (
            <SkeletonText key={row} lines={2} />
          ))}
        </div>
      ) : state === "error" ? (
        <div className="flex flex-col items-center gap-3 p-6 text-center">
          <p className="text-theme-sm text-foreground-muted">{t("error")}</p>
          <Button variant="outline" size="sm" onClick={onRetry}>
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
                  <NotificationRow key={item.id} item={item} onOpen={() => onMarkRead([item.id])} />
                ))}
              </ul>
            </section>
          ))}
          {undated.length > 0 && (
            <ul>
              {undated.map((item) => (
                <NotificationRow key={item.id} item={item} onOpen={() => onMarkRead([item.id])} />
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
          onClick={onFollow}
          className="border-border text-theme-sm text-foreground-muted hover:bg-surface-raised hover:border-border-strong focus-visible:outline-ring rounded-control mt-3 flex min-h-11 items-center justify-center border transition-colors focus-visible:outline-2"
        >
          {t("view-all")}
        </Link>
      )}
    </>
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
