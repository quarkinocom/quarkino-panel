/**
 * An operator's inbox, read out of an untyped response.
 *
 * `GET /me/notifications` answers `additionalProperties: true` — no schema, so
 * it sits in the 19% of Quarkino's operations that generation cannot protect.
 * Typecheck will not catch a shape change here, which means this file has to:
 * read the shapes a server plausibly sends, **rebuild every value**, and treat
 * anything unrecognised as absent rather than rendering it.
 *
 * That is not tidiness. A notification is text somebody else wrote arriving in
 * the chrome of the panel, and passing an unread field through is how an
 * object ends up rendered as `[object Object]` in a place an operator trusts.
 *
 * Pure: no React, no fetch. The reader and the grouping are the parts worth
 * testing and the parts a screenshot cannot show.
 */

import { isoDayIn } from "../format.ts";

export interface AppNotification {
  id: string;
  /** What it says. Server text, already localised — never translated again. */
  title: string;
  /** A second line, where the server sent one. */
  body?: string;
  /** ISO 8601. Absent where the server did not send a usable one. */
  at?: string;
  /** Where it points. Relative, and only ever a path the server supplied. */
  href?: string;
  read: boolean;
}

export interface NotificationInbox {
  items: AppNotification[];
  /**
   * The server's number, not `items.filter(...).length`.
   *
   * The two differ the moment the endpoint returns a capped list, and a badge
   * that counts what happens to be on screen is decorative — which is the
   * defect this replaces rather than reproduces.
   */
  unread: number;
}

export const EMPTY_INBOX: NotificationInbox = { items: [], unread: 0 };

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function asString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() !== "" ? value : undefined;
}

/**
 * A path this panel is willing to navigate to.
 *
 * Same-origin and relative only. A notification is attacker-influenced text in
 * many products, and a `href` taken on trust is an open redirect wearing the
 * panel's own chrome — `security-review` names exactly this. A scheme-relative
 * `//evil.test/x` has no colon in it, so it is rejected explicitly rather than
 * by looking for one.
 */
function asPath(value: unknown): string | undefined {
  const raw = asString(value);
  if (!raw) return undefined;
  if (raw.startsWith("//")) return undefined;
  return raw.startsWith("/") ? raw : undefined;
}

/** An ISO date the reader's formatter will accept, or nothing. */
function asInstant(value: unknown): string | undefined {
  const raw = asString(value);
  if (!raw) return undefined;
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed.toISOString();
}

/**
 * One notification, rebuilt field by field.
 *
 * Returns `null` for anything without an id and a title: a row with no words
 * in it is not a notification, and rendering an empty line is worse than
 * dropping it — the operator counts rows.
 */
export function readNotification(value: unknown): AppNotification | null {
  const record = asRecord(value);
  if (!record) return null;

  const id = asString(record.id) ?? asString(record._id) ?? asString(record.uuid);
  // Three names for the same field, because the response promises none of
  // them and two products will not choose the same one.
  const title = asString(record.title) ?? asString(record.subject) ?? asString(record.message);
  if (!id || !title) return null;

  return {
    id,
    title,
    body: asString(record.body) ?? asString(record.description),
    at: asInstant(record.createdAt) ?? asInstant(record.created_at) ?? asInstant(record.at),
    href: asPath(record.href) ?? asPath(record.url) ?? asPath(record.adminPath),
    // Unread unless the server said otherwise. The other default marks
    // everything read on a shape change and silently empties the badge.
    read: record.read === true || record.readAt != null || record.read_at != null,
  };
}

/**
 * The whole inbox, from whatever the endpoint returned.
 *
 * The list arrives under one of several names and the count under another, so
 * both are looked for rather than assumed. A response that yields nothing
 * readable is an empty inbox, never a thrown error: a bell that crashes the
 * header is worse than a bell with nothing in it.
 */
export function readInbox(body: unknown): NotificationInbox {
  const root = asRecord(body);
  const rawItems = Array.isArray(body)
    ? body
    : Array.isArray(root?.items)
      ? root.items
      : Array.isArray(root?.notifications)
        ? root.notifications
        : Array.isArray(root?.data)
          ? root.data
          : [];

  const items = rawItems.map(readNotification).filter((item): item is AppNotification => !!item);

  const counted = root?.unread ?? root?.unreadCount ?? root?.unread_count;
  const unread =
    typeof counted === "number" && Number.isFinite(counted) && counted >= 0
      ? Math.floor(counted)
      : // Only as a fallback. A count derived from a capped list is wrong by
        // however much the cap hid, which is why the server's own number is
        // preferred wherever it sent one.
        items.filter((item) => !item.read).length;

  return { items, unread };
}

/** The body `POST /me/notifications/read` wants. Omitting `ids` marks all. */
export function markReadBody(ids?: readonly string[]): { ids?: string[] } {
  return ids && ids.length > 0 ? { ids: [...ids] } : {};
}

/** The inbox with those ids read, applied locally while the request is out. */
export function withRead(inbox: NotificationInbox, ids?: readonly string[]): NotificationInbox {
  const target = ids && ids.length > 0 ? new Set(ids) : null;
  const items = inbox.items.map((item) =>
    !item.read && (!target || target.has(item.id)) ? { ...item, read: true } : item,
  );
  const cleared = inbox.items.filter(
    (item) => !item.read && (!target || target.has(item.id)),
  ).length;
  return { items, unread: Math.max(0, inbox.unread - cleared) };
}

export interface NotificationDay {
  /** A date in the group, for the heading the caller formats. */
  date: Date;
  items: AppNotification[];
}

/**
 * Grouped by day, in the reader's own calendar.
 *
 * There is no kind or category to group by — the payload is untyped and the
 * spec promises none — so the grouping is recency, which is the one thing the
 * reader needs anyway. A calendar day rather than a 24-hour window,
 * because "today" is a day boundary and a notification from 23:50 last night
 * is yesterday's whatever the clock says now.
 *
 * Undated notifications keep their place at the end rather than being dropped:
 * the server sent them, and hiding a row because a field was missing is how an
 * operator misses the one that mattered.
 */
export function groupByDay(
  items: readonly AppNotification[],
  timeZone?: string,
): {
  days: NotificationDay[];
  undated: AppNotification[];
} {
  const days: NotificationDay[] = [];
  const undated: AppNotification[] = [];

  for (const item of items) {
    if (!item.at) {
      undated.push(item);
      continue;
    }
    const date = new Date(item.at);
    // The configured zone's day, because the heading above the group is
    // printed in that zone. Grouped by UTC day, two notifications at
    // 21:00Z and 22:00Z would share a heading in Tehran that is right for one
    // of them and a day off for the other.
    const existing = days.find((day) => isoDayIn(day.date, timeZone) === isoDayIn(date, timeZone));
    if (existing) existing.items.push(item);
    else days.push({ date, items: [item] });
  }

  return { days, undated };
}
