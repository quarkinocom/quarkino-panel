import { listShortLinkClicks } from "@/lib/api/generated/quarkino-operations";
import type { Answer, Row } from "@/lib/api/shapes";
import type { Chip, Reading, RecordSource } from "@/lib/pages/binding";

export type Redirect = Answer<"getRedirect">;
export type Missed = Row<"listNotFoundUrls", "notFoundPaths">;
export type Run = NonNullable<Answer<"getLinkCheck">["data"]>;
export type Finding = Row<"listLinkCheckResults", "results">;
export type ShortLink = Answer<"getShortLink">;
export type Clicks = Answer<"listShortLinkClicks">;

/** Who made it. The server names nobody for a rule or a link it made itself. */
export const makerOf = (
  { actor, createdById }: Pick<Redirect, "actor" | "createdById">,
  { words }: Reading,
): string => actor?.displayName ?? createdById ?? words("system");

/** `/s/<key>`: the address without the shop it is on, which the contract does not say. */
export const addressOf = ({ key }: Pick<ShortLink, "key">) => `/s/${key}`;

export type LinkState = "live" | "paused" | "expired";

export function linkState(
  { enabled, expiresAt }: Pick<ShortLink, "enabled" | "expiresAt">,
  now = Date.now(),
): LinkState {
  if (!enabled) return "paused";
  return expiresAt && Date.parse(expiresAt) <= now ? "expired" : "live";
}

const STATE_TONES: Record<LinkState, Chip["tone"]> = {
  live: "success",
  paused: "warning",
  expired: "neutral",
};

export const stateChip = (link: ShortLink, { words }: Reading): Chip => {
  const state = linkState(link);
  return { label: words(state), tone: STATE_TONES[state] };
};

/** What the answer to one address says. Without a status nothing answered. */
export function answerChip({ statusCode }: Finding, { words }: Reading): Chip {
  if (!statusCode) return { label: words("no-answer"), tone: "danger" };
  // Refused to a robot is not gone: a person may well reach it.
  const refused = statusCode === 401 || statusCode === 403 || statusCode === 429;
  return { label: String(statusCode), tone: refused ? "warning" : "danger" };
}

const DAY = 86_400_000;
const isoDay = (at: number) => new Date(at).toISOString().slice(0, 10);

/** The last days up to `now`, oldest first, by the server's clock: UTC. */
export const lastDays = (count: number, now = Date.now()): string[] =>
  Array.from({ length: count }, (_, index) => isoDay(now - (count - 1 - index) * DAY));

/** How many days the chart of a link's clicks goes back. */
export const CLICK_DAYS = 30;

export const clicksOfLink: RecordSource<Clicks> = {
  operation: listShortLinkClicks,
  // `to` is not in the window itself, so today is asked for with tomorrow.
  query: () => {
    const now = Date.now();
    return { from: isoDay(now - (CLICK_DAYS - 1) * DAY), to: isoDay(now + DAY) };
  },
};
