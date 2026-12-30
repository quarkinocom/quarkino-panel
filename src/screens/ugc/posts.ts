import type { Answer, Row } from "@/lib/api/shapes";
import type { Chip, Reading } from "@/lib/pages/binding";

export type Post = Row<"listUgcPosts", "items">;
export type Detail = Answer<"getUgcPost">;
export type Profile = Row<"listUgcProfiles", "items">;
type Standing = Pick<Post, "status">;

export const STATUSES = ["PENDING", "APPROVED", "REJECTED", "SPAM"] as const;
export const KINDS = ["REVIEW", "COMMENT"] as const;

/** A row that came without an id is listed, and offered nothing that needs one. */
export const idOf = (one: { id?: string }) => one.id ?? "";
export const hasId = (one: { id?: string }) => Boolean(one.id);

const known = (list: readonly string[], value: string | undefined): value is string =>
  value !== undefined && list.includes(value);

export function statusChip({ status }: Standing, { words }: Reading): Chip | null {
  if (status === undefined) return null;
  const label = known(STATUSES, status) ? words(status.toLowerCase()) : status;
  return {
    label,
    tone:
      status === "APPROVED"
        ? "success"
        : status === "PENDING"
          ? "warning"
          : status === "REJECTED" || status === "SPAM"
            ? "danger"
            : "neutral",
  };
}

export const kindChip = ({ kind }: Pick<Post, "kind">, { words }: Reading): Chip | null =>
  kind === undefined
    ? null
    : { label: known(KINDS, kind) ? words(kind.toLowerCase()) : kind, tone: "info" };

export function flags(
  post: Pick<Post, "reportCount" | "isPrivate" | "isOfficial" | "authorPrivate">,
  { words }: Reading,
) {
  const chips: Chip[] = [];
  if (post.reportCount !== undefined && post.reportCount > 0)
    chips.push({ label: words("reports", { count: post.reportCount }), tone: "danger" });
  // Whose wish it was decides who may undo it.
  if (post.authorPrivate === true) chips.push({ label: words("author-private"), tone: "neutral" });
  else if (post.isPrivate === true) chips.push({ label: words("private"), tone: "neutral" });
  if (post.isOfficial === true) chips.push({ label: words("official"), tone: "info" });
  return chips;
}

/** Whoever wrote it: the account, or the name a guest gave, or nobody. */
export function whoWrote(post: Pick<Post, "author" | "authorName">, { words }: Reading): string {
  if (post.author) return post.author.deleted ? words("erased") : post.author.displayName;
  return post.authorName || words("anonymous");
}

const SNIPPET = 90;

/** What a post is called: its own title, or the start of what it says. */
export function called(post: Pick<Post, "title" | "bodySource">): string {
  const said = post.title || post.bodySource || "";
  return said.length > SNIPPET ? `${said.slice(0, SNIPPET).trimEnd()}…` : said;
}

export const profileName = (profile: Pick<Profile, "displayName" | "handle">) =>
  profile.displayName || profile.handle;
