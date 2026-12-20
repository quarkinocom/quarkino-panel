/**
 * Moving one item between ordered groups — a card between the columns of a
 * board — and saying where it landed.
 *
 * `order.ts` is the flat list. This is the same bargain one level up, for the
 * same reason: the half that can be wrong is an index at a boundary, and jsdom
 * lays nothing out. Pure, id-keyed, and the input is never mutated.
 */

/** Each group's id, and the ids in it, in order. */
export type Groups = Readonly<Record<string, readonly string[]>>;

/** Where an item ended up, in the terms an announcement needs. */
export interface GroupMove {
  groups: Record<string, string[]>;
  /** The group it is in now. */
  group: string;
  /** 1-based, because it is read out to a person. */
  position: number;
  /** How many the group holds now, including it. */
  total: number;
}

/** The group holding `id`, or `null`. */
export function groupOf(groups: Groups, id: string): string | null {
  for (const [group, ids] of Object.entries(groups)) if (ids.includes(id)) return group;
  return null;
}

/**
 * Move `id` into `group` at `index`, or return `null` when nothing would move.
 *
 * The index is where it will sit **once it is there**, and is clamped: a drop
 * past the end of a column is a drop at its end. `null` for an unknown item or
 * group and for a move to exactly where it already is, because a caller has to
 * tell *moved* from *did not move* — one is announced and the other is silence.
 */
export function moveToGroup(
  groups: Groups,
  id: string,
  group: string,
  index: number = Number.POSITIVE_INFINITY,
): GroupMove | null {
  const from = groupOf(groups, id);
  const target = groups[group];
  if (from === null || target === undefined) return null;

  const without = target.filter((other) => other !== id);
  const at = Math.max(0, Math.min(without.length, index));
  if (from === group && groups[from]?.indexOf(id) === at) return null;

  const next: Record<string, string[]> = {};
  for (const [key, ids] of Object.entries(groups)) next[key] = ids.filter((other) => other !== id);
  next[group] = [...without.slice(0, at), id, ...without.slice(at)];
  return { groups: next, group, position: at + 1, total: next[group].length };
}

/**
 * Move `id` to wherever `overId` is — what a pointer drop onto another item
 * reports. The dragged item takes the other's place.
 *
 * `overId`'s index in its group is the answer in both cases, which is the
 * point worth writing down: dropped onto a card in **another** column it lands
 * before that card; dropped onto one **below it in its own** column it lands
 * after — because it left from above, and the index counts the list it is
 * leaving. `order.ts`'s `moveOver` records the same fact for a flat list.
 */
export function moveOverItem(groups: Groups, id: string, overId: string): GroupMove | null {
  const group = groupOf(groups, overId);
  if (group === null || id === overId) return null;
  return moveToGroup(groups, id, group, (groups[group] ?? []).indexOf(overId));
}

/** One place earlier or later in its own group, or `null` at either end. */
export function moveWithinGroup(groups: Groups, id: string, delta: -1 | 1): GroupMove | null {
  const group = groupOf(groups, id);
  if (group === null) return null;
  const index = (groups[group] ?? []).indexOf(id) + delta;
  if (index < 0 || index >= (groups[group] ?? []).length) return null;
  return moveToGroup(groups, id, group, index);
}
