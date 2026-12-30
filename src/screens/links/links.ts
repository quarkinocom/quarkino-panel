import { listShortLinkClicks, runReport } from "@/lib/api/generated/quarkino-operations";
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

/** It covers every address a type or a taxonomy had, and its own two are only tokens. */
export const isAddressRule = ({ matchKind }: Pick<Redirect, "matchKind">) =>
  matchKind === "address";

/** The type or taxonomy by its name, or by its key once it is deleted. */
const coveredName = ({ appliesTo }: Redirect) => appliesTo?.name ?? appliesTo?.key ?? "";
export const coversWords = (rule: Redirect, { words }: Reading) =>
  words(`covers-${rule.appliesTo?.kind ?? "type"}`, { name: coveredName(rule) });

/** What a rule is called: the address it is on, or whose old addresses it covers. */
export const ruleName = (rule: Redirect, { words }: Reading) =>
  isAddressRule(rule) ? words("old-addresses-of", { name: coveredName(rule) }) : rule.sourcePath;
export const ruleTarget = (rule: Redirect, { words }: Reading) =>
  isAddressRule(rule) ? words("address-today") : rule.target;

/** The page of the type or taxonomy, which is gone with it. */
export const coveredHref = ({ appliesTo }: Redirect): string | null =>
  appliesTo?.id
    ? `/content/${appliesTo.kind === "type" ? "types" : "taxonomy"}/${encodeURIComponent(appliesTo.id)}`
    : null;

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

type Report = Extract<Answer<"runReport">, { rows: unknown }>;

/** The clicks of one link by campaign, over the days its chart shows. */
export const campaignsOf = (key: string): RecordSource<Report> => ({
  operation: runReport,
  params: () => ({ key: "links.short_link_campaigns" }),
  // This window has its last day in it, where the clicks' own has not.
  query: () => {
    const now = Date.now();
    return { key, from: isoDay(now - (CLICK_DAYS - 1) * DAY), to: isoDay(now) };
  },
});

export interface Campaign {
  name: string;
  clicks: number;
}

/** The rows of that report, the most clicked first, with its two buckets in words. */
export const campaignsIn = ({ rows }: Pick<Report, "rows">, { words }: Reading): Campaign[] =>
  rows
    .map(({ campaign, clicks }) => ({
      name:
        campaign === "(other)"
          ? words("other-campaigns")
          : String(campaign ?? "") || words("no-campaign"),
      clicks: Number(clicks ?? 0),
    }))
    .sort((a, b) => b.clicks - a.clicks);
