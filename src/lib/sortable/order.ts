/**
 * Moving one item in a flat list, and saying where it landed.
 *
 * Its own module because this is the half that can be **wrong** — an off-by-one
 * at a boundary, a move that silently drops an item, an announcement counting
 * from zero — and jsdom lays nothing out, so arithmetic left inside a component
 * is arithmetic no test can hold.
 *
 * It is also the third copy of a `splice`-out-`splice`-in in this repository:
 * `moveWidget` in `src/lib/dashboard/types.ts`, `move` in
 * `src/components/fields/MediaField.tsx`, and `moveWithinSiblings` in
 * `src/lib/tree/model.ts`. This one is the flat, id-keyed shape the four
 * `…/reorder` endpoints ask for, and it is where the other two should converge
 * when somebody has a reason to touch them.
 *
 * Everything here is pure and takes ids rather than elements, because the
 * ordering is what a server is sent — `{ fieldIds }`, `{ blockIds }`,
 * `{ orderedIds }`, `{ orderedItemIds }`: four names for one array.
 */

/** Where an item ended up, in the terms an announcement needs. */
export interface MoveOutcome {
  /** The whole new ordering, which is what a reorder endpoint takes. */
  order: string[];
  /** 1-based, because it is read out to a person. */
  position: number;
  total: number;
}

/**
 * Move `id` by `delta` places, or return `null` when it cannot go.
 *
 * `null` rather than an unchanged copy: the caller has to know the difference
 * between *moved to where it already was* and *did not move*, because one of
 * them is announced and the other is silence. `moveWidget` returns a copy here
 * and its caller announces a move that did not happen.
 */
export function moveBy(order: readonly string[], id: string, delta: number): MoveOutcome | null {
  const index = order.indexOf(id);
  if (index === -1) return null;
  const target = index + delta;
  if (target < 0 || target >= order.length) return null;
  return { order: spliceTo(order, id, index, target), position: target + 1, total: order.length };
}

/**
 * Move `id` to an absolute index — what a pointer drop produces.
 *
 * Clamped rather than refused. A drop past the end of the list is a drop at the
 * end, which is what the pointer meant; a keyboard press past the end is a
 * press that should do nothing, which is why `moveBy` refuses instead.
 */
export function moveTo(order: readonly string[], id: string, index: number): MoveOutcome | null {
  const from = order.indexOf(id);
  if (from === -1) return null;
  const target = Math.max(0, Math.min(order.length - 1, index));
  if (target === from) return null;
  return { order: spliceTo(order, id, from, target), position: target + 1, total: order.length };
}

/**
 * Move `id` to wherever `overId` currently is — what a sortable drop reports.
 *
 * Expressed in terms of the item dropped *over* rather than an index, because
 * that is what a collision gives you, and computing the index at the call site
 * is where a caller gets it wrong: the index of `overId` in the list *including*
 * the item being moved is not the index it will occupy once that item is gone,
 * except that here it is, because the item is removed before it is inserted.
 * Written down rather than left to be rediscovered.
 */
export function moveOver(order: readonly string[], id: string, overId: string): MoveOutcome | null {
  const to = order.indexOf(overId);
  if (to === -1) return null;
  return moveTo(order, id, to);
}

function spliceTo(order: readonly string[], id: string, from: number, to: number): string[] {
  const next = [...order];
  next.splice(from, 1);
  next.splice(to, 0, id);
  return next;
}
