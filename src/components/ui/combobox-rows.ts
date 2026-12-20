/**
 * Which row an arrow key lands on, and where the list must be scrolled for that
 * row to be visible.
 *
 * `Combobox` grew a row at the foot of its listbox that does something instead
 * of choosing something — "create the thing you just typed". That row is in the
 * arrow ring, so the ring stopped being "the enabled options" and became "the
 * enabled options and possibly one more thing that is not one of them", and the
 * wrap-around across that boundary is the half that can be wrong.
 *
 * The scrolling half arrived with it and for the same reason. `Combobox` never
 * scrolled its active option into view at all: arrowing twelve rows down a list
 * of four hundred left the highlight off the bottom of the panel with
 * `scrollTop` still at zero, so the operator saw nothing move. That was
 * survivable while the ring was only options and a mouse was doing the
 * scrolling; it stops being survivable when `End` is the documented way to
 * reach a row that acts.
 *
 * Split out for the reason `editor-direction.ts` and `status-readout-side.ts`
 * were: jsdom lays nothing out, so arithmetic left inside a component is
 * arithmetic no test can hold. Nothing here touches the DOM or React.
 */

/**
 * A row the keyboard can reach.
 *
 * A discriminated union rather than a sentinel string in the value space. A
 * sentinel would have to be a value no option could ever carry, and options
 * come from a server: there is no such string, only strings nobody has sent
 * yet.
 */
export type RowRef = { kind: "option"; value: string } | { kind: "action" };

/** Two refs naming the same row. */
export function sameRow(a: RowRef | null | undefined, b: RowRef | null | undefined): boolean {
  if (!a || !b) return false;
  if (a.kind !== b.kind) return false;
  return a.kind === "option" && b.kind === "option" ? a.value === b.value : true;
}

/**
 * The ring, in the order it is drawn.
 *
 * The action goes last because it is drawn last, and because first would put
 * "create a new one" in front of the answer whenever the answer is already
 * there — `move` starting at index 0 is what makes the first *option* active
 * on open, which is the behaviour the ARIA pattern and every operator expects.
 */
export function navigableRows(
  enabledValues: readonly string[],
  hasAction: boolean,
): readonly RowRef[] {
  const rows: RowRef[] = enabledValues.map((value) => ({ kind: "option", value }));
  if (hasAction) rows.push({ kind: "action" });
  return rows;
}

/**
 * Where the active row is when the operator has not moved it yet.
 *
 * The first row, which is the first option — *unless* nothing matched, in which
 * case the first row is the action and that is exactly right: type a name that
 * is not in the list, press Enter, create it. The alternative, leaving nothing
 * active when the list is empty, makes Enter do nothing at the one moment the
 * action is the only thing on offer.
 */
export function defaultRow(rows: readonly RowRef[]): RowRef | null {
  return rows[0] ?? null;
}

/**
 * The row `delta` steps away, wrapping.
 *
 * `delta` is +1 for ArrowDown and -1 for ArrowUp; nothing else is passed, but
 * any integer works and wraps the same way. With nothing active yet, down
 * starts at the top and up starts at the bottom — which is what an operator who
 * presses ArrowUp on a closed field means, and is why this is not simply
 * "index 0".
 */
export function rowAfter(
  rows: readonly RowRef[],
  current: RowRef | null,
  delta: number,
): RowRef | null {
  if (rows.length === 0) return null;
  const index = rows.findIndex((row) => sameRow(row, current));
  if (index === -1) return rows[delta > 0 ? 0 : rows.length - 1] ?? null;
  // `% length` after adding `length` so a negative delta cannot produce a
  // negative index — the modulo of a negative number is negative in JS, which
  // is the arithmetic this module exists to have a test for. The result is
  // always in range of a list the guard above has already found non-empty, so
  // `null` is never reached.
  return rows[(((index + delta) % rows.length) + rows.length) % rows.length] ?? null;
}

/** One element's extent along the block axis, in the same frame as the others. */
export interface Extent {
  start: number;
  end: number;
}

/**
 * Where the list has to be scrolled so the active row is fully inside it.
 *
 * Returns the new `scrollTop`, which is what the caller assigns — never a
 * `scrollIntoView`. The difference matters: the panel is `position: fixed`, so
 * asking the platform to bring a row into view is asking it to scroll every
 * ancestor that can move, and the page underneath is one of them. Moving the
 * list's own `scrollTop` cannot move anything else.
 *
 * Both extents are viewport coordinates, which is what `getBoundingClientRect`
 * hands over, so the arithmetic never has to know where the panel is. Vertical
 * only, and therefore direction-agnostic: an RTL list scrolls down, not
 * mirrored.
 */
export function scrollTopFor(list: Extent, row: Extent, scrollTop: number): number {
  // Above the top edge wins over below the bottom one, for a row taller than
  // the list: aligning its top is readable, aligning its bottom is the middle
  // of a sentence.
  if (row.start < list.start) return scrollTop - (list.start - row.start);
  if (row.end > list.end) return scrollTop + (row.end - list.end);
  return scrollTop;
}
