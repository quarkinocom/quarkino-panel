/**
 * What a typed or pasted list of tags becomes.
 *
 * Split out of `tags-input.tsx` for the reason `pagination-window.ts` was:
 * every mistake worth catching in a tag field is in here — which separators
 * count, what is a duplicate, what a cap refuses — and none of it needs a
 * layout to be tested.
 */

import { normaliseForSearch } from "@/lib/search/normalise";

/**
 * The separators a list may arrive with. The Latin comma and the Persian one
 * (U+060C), because a Persian keyboard types the second where an English one
 * types the first; both semicolons, for the same reason; and a newline and a
 * tab, which is what a pasted column is.
 */
const SEPARATORS = /[,،;؛\n\t]+/;

/** Keys that commit what has been typed so far. */
export const COMMIT_KEYS: ReadonlySet<string> = new Set(["Enter", ",", "،"]);

/** Whether a piece of text holds a separator, and so is more than one tag. */
export const hasSeparator = (text: string): boolean => SEPARATORS.test(text);

/** A typed or pasted string as the tags in it, trimmed, with the empties dropped. */
export function splitTags(raw: string): string[] {
  return raw
    .split(SEPARATORS)
    .map((part) => part.trim())
    .filter(Boolean);
}

/**
 * What two tags are compared on. `normaliseForSearch`, so `۱۴۰۵` and
 * `1405` are one tag, as are `كتاب` and `کتاب` and `Report` and `report`. For
 * comparison only: the tag keeps what was typed.
 */
export const tagKey = (tag: string): string => normaliseForSearch(tag);

export interface TagAddition {
  /** The list after the addition. */
  next: string[];
  /** What went in, as typed. */
  added: string[];
  /** What was already there, or twice in what was offered. */
  duplicates: string[];
  /** What the cap turned away. */
  refused: string[];
}

/**
 * Adds what was offered to the list, in order, keeping the first spelling of
 * each tag and stopping at `max`.
 *
 * A duplicate is never an error the operator has to fix — the tag they meant
 * is already there — so it is reported rather than refused, and the caller
 * says so once.
 */
export function addTags(
  current: readonly string[],
  offered: readonly string[],
  max?: number,
): TagAddition {
  const seen = new Set(current.map(tagKey));
  const next = [...current];
  const added: string[] = [];
  const duplicates: string[] = [];
  const refused: string[] = [];
  for (const raw of offered) {
    const tag = raw.trim();
    if (!tag) continue;
    const key = tagKey(tag);
    if (seen.has(key)) {
      duplicates.push(tag);
      continue;
    }
    if (max !== undefined && next.length >= max) {
      refused.push(tag);
      continue;
    }
    seen.add(key);
    next.push(tag);
    added.push(tag);
  }
  return { next, added, duplicates, refused };
}
