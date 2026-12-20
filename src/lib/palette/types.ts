/**
 * What a command palette can offer, and how it decides what to offer first.
 *
 * Pure: no React, no DOM, no fetch. The ranking is the part most worth testing
 * and the hardest to see in a screenshot, so it lives where a test can reach it
 * without rendering anything.
 */

import type { ReactNode } from "react";

import { matchScore } from "../search/normalise.ts";

/**
 * One row.
 *
 * `kind` is the split `operator-experience` cares about. A palette that only
 * navigates is a menu with a text box; the reason an operator lives in one is
 * that it also *does* things — and a row that performs an action needs to look
 * different from a row that moves you somewhere, before it is pressed.
 */
export interface PaletteItem {
  /** Stable across sessions: recency is keyed on it. */
  id: string;
  kind: "destination" | "action";
  /** Already translated, or the server's own text. The base names nothing. */
  label: string;
  /** A second line: where it lives, what it belongs to. */
  description?: string;
  /** Group heading, already translated or server-supplied. */
  group: string;
  /** Where a destination goes. Never constructed from an id — the source supplies it. */
  href?: string;
  /** What an action does. */
  run?: () => void;
  /**
   * What the session must have. **Client RBAC is UX** — this hides a row, and
   * the server still refuses the request behind it.
   */
  capability?: string;
  /** Extra words to match on that are not shown — synonyms, the old name. */
  keywords?: readonly string[];
  /**
   * A glyph at the row's start. Decoration: the label is what the row
   * says, so the glyph is hidden from a screen reader. A local row only — the
   * server's search results carry no icon field in either spec.
   */
  icon?: ReactNode;
  /**
   * The chord this row is also bound to elsewhere, written the way
   * `resolveChord` takes it — `Mod+S`, never `Ctrl+S`. The palette is
   * where an operator learns the keyboard, so the row prints it and announces
   * it through `aria-keyshortcuts`. The palette does not bind it: a row that
   * claims a chord nothing binds is a lie in two places, so only name one the
   * source actually handles.
   */
  shortcut?: string;
}

/** How often, and how recently, an operator has used each row. */
export interface PaletteUsage {
  /** Item id → number of times chosen. */
  counts: Record<string, number>;
  /** Item ids, most recently used first. Capped. */
  recent: readonly string[];
}

export const EMPTY_USAGE: PaletteUsage = { counts: {}, recent: [] };

/** How many recents are kept. Beyond this it is not a shortlist, it is history. */
export const RECENT_LIMIT = 8;

/**
 * Where usage is remembered.
 *
 * A seam for the same reason the saved-view store is one: **Quarkino has
 * no endpoint for this.** Its search is stateless, so per-user persistence is the browser's until a fork has
 * somewhere better to put it.
 */
export interface PaletteUsageStore {
  read: () => PaletteUsage;
  record: (id: string) => void;
}

/**
 * Rank items against what has been typed.
 *
 * Three rules, in order:
 *
 * 1. **A row that does not match is gone.** Not dimmed, not sorted last.
 * 2. **A better match wins** — exact, then prefix, then substring. Typing the
 *    whole name of a thing puts that thing first.
 * 3. **Ties break on use.** Recency first, then frequency. This is what AC 6
 *    asks for, and it only applies within a tier: a thing used forty times does
 *    not outrank an exact match on the thing being typed.
 *
 * With an empty term every item matches, so the order is purely use — which is
 * what makes an empty palette useful rather than an alphabetical list of
 * everything.
 */
export function rankItems(
  items: readonly PaletteItem[],
  term: string,
  usage: PaletteUsage = EMPTY_USAGE,
): PaletteItem[] {
  const scored = items
    .map((item) => {
      // Keywords are matched but never displayed: the old name of a screen, or
      // the word an operator's previous product used for it.
      const haystacks = [item.label, item.description, ...(item.keywords ?? [])];
      const score = Math.max(...haystacks.map((text) => (text ? matchScore(text, term) : 0)));
      return { item, score };
    })
    .filter((entry) => entry.score > 0);

  const recentRank = (id: string) => {
    const index = usage.recent.indexOf(id);
    return index === -1 ? Number.MAX_SAFE_INTEGER : index;
  };

  return scored
    .sort((a, b) => {
      if (a.score !== b.score) return b.score - a.score;
      const recency = recentRank(a.item.id) - recentRank(b.item.id);
      if (recency !== 0) return recency;
      const counts = (usage.counts[b.item.id] ?? 0) - (usage.counts[a.item.id] ?? 0);
      if (counts !== 0) return counts;
      // Then the shorter label, which is the one with less text around the
      // term: typing "user" should reach Users before User roles. Alphabetical
      // order put them the other way round, and "roles" is not something the
      // operator typed.
      const length = a.item.label.length - b.item.label.length;
      if (length !== 0) return length;
      // Last resort, so the order is at least stable between renders.
      return a.item.label.localeCompare(b.item.label);
    })
    .map((entry) => entry.item);
}

/**
 * Ranked items, split into the groups they declare, in first-appearance order.
 *
 * Groups are ordered by their best row rather than by a fixed list, so the
 * section holding what was typed rises to the top instead of sitting under two
 * sections that matched nothing much.
 */
export function groupItems(
  items: readonly PaletteItem[],
): { group: string; items: PaletteItem[] }[] {
  const groups: { group: string; items: PaletteItem[] }[] = [];
  for (const item of items) {
    const existing = groups.find((entry) => entry.group === item.group);
    if (existing) existing.items.push(item);
    else groups.push({ group: item.group, items: [item] });
  }
  return groups;
}

/** Usage with one more use of `id` folded in. Pure, so the store can be anything. */
export function withUse(usage: PaletteUsage, id: string): PaletteUsage {
  return {
    counts: { ...usage.counts, [id]: (usage.counts[id] ?? 0) + 1 },
    recent: [id, ...usage.recent.filter((other) => other !== id)].slice(0, RECENT_LIMIT),
  };
}
