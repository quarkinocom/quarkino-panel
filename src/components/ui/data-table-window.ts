/**
 * Which rows a scroll position puts in view, once some of them are taller than
 * the rest.
 *
 * `data-table.tsx` windows a large page with arithmetic rather than a
 * dependency, and the arithmetic it had assumed **one height for every row**:
 * the top of row *i* is `i × rowHeight`, the spacer above the window is
 * `start × rowHeight`, and the scroll position divides back into an index. An
 * expanded row breaks all three at once, and it does not break them quietly.
 *
 * ## What the uniform version did — measured before this was written
 *
 * `/catalog/DataTable`, the `overflow` cell: 4,000 rows at 44px, four rows open
 * at the top holding 894px of panel between them. Driven in Chromium, the same
 * page and the same gestures with only this file's arithmetic swapped out:
 *
 * | | uniform height | this |
 * |---|---|---|
 * | the scroll range | **176,065 ↔ 176,959** — 894px of it appears and disappears as the open rows enter and leave the window, so the scrollbar thumb changes size while you drag it | 176,959, steady to ±54px, and that ±54 is the *loading* panel's skeleton arriving on its own 200 ms threshold |
 * | a 500px drag | the top of the viewport is **Record 11** | **Record 4** |
 * | asking for `scrollTop = 1000` | lands at **989**: the content above shrank under the pointer mid-gesture | 1000 |
 * | at `scrollTop = 88,000` | **Record 2000** | **Record 1979**, which is `(88,000 − 894) / 44` |
 *
 * The last row is the one that settles it. The error is not a rounding drift
 * that accumulates over four thousand rows; it is a **constant displacement of
 * exactly the open panels' height**, present at every scroll position — 894px
 * is 20 rows, and the scrollbar and the rows disagree by 21 of them from the
 * first pixel to the last.
 *
 * ## So expansion is not refused above a row count
 *
 * That was the other acceptable outcome and it was weighed. Against it: the
 * cliff. `VIRTUALISE_ABOVE` is 100 and the default page sizes stop at 100, so
 * a fork that offers a 200-row page would have expansion for an operator who
 * picks 100 and silently not for the one who picks 200 — the same table,
 * behaving differently, for a reason no operator can see. And a disabled
 * disclosure control on four thousand rows is four thousand controls
 * apologising.
 *
 * For it: this file, which is forty lines of arithmetic and the same shape as
 * the arithmetic already there. **Only open rows differ in height**, and an
 * operator opens a handful, so every function here is O(open) rather than
 * O(rows) — a sorted list of the exceptions, walked, rather than a prefix sum
 * over four thousand entries.
 *
 * ## What it cannot know, stated rather than discovered later
 *
 * A panel that has never been rendered has never been measured, and counts as
 * zero until it is. In practice that is not reachable by opening a row — a row
 * is opened by pressing a control that is on screen, so it is measured
 * immediately — but a caller restoring a saved set of open rows can hand this
 * an open row far below the window, and the scrollbar is short by that panel's
 * height until the window reaches it. Zero rather than an estimate,
 * deliberately: an estimate is wrong in a direction nobody can predict, and
 * the correction when the real height arrives is the same size either way.
 *
 * Split out of the component for the reason `toolbar-hint.ts` and
 * `progress-value.ts` were: jsdom lays nothing out, so a component test cannot
 * be asked where a window ended up — but it can be asked what 4,000 rows, a
 * 48px row and four open panels resolve to, which is where every mistake worth
 * catching is.
 */

/** One open row and the height its panel measured. */
export interface OpenPanel {
  /** The parent row's index within the page. */
  index: number;
  /** The panel's own height in pixels. The parent row's is `rowHeight`. */
  height: number;
}

export interface RowWindow {
  /** First row rendered, inclusive. */
  start: number;
  /** Last row rendered, exclusive. */
  end: number;
  /** The spacer above the window, in pixels. */
  before: number;
  /** The spacer below it. */
  after: number;
  /** Every row and every open panel — what the scrollbar is measuring. */
  total: number;
}

export interface RowWindowInput {
  rowCount: number;
  rowHeight: number;
  scrollTop: number;
  /** How many rows the window holds. */
  viewportRows: number;
  /** Rows rendered beyond it, so a fast scroll does not show a gap. */
  overscan: number;
  /** Open panels, in any order. Sorted and de-duplicated here. */
  panels?: readonly OpenPanel[];
}

/**
 * The open panels, in row order, with everything unusable dropped.
 *
 * Every other function here walks this list assuming it is sorted, positive
 * and inside the page, so exactly one place enforces that. A height of zero is
 * dropped rather than kept, because a panel contributing nothing is
 * indistinguishable from a row that is not open and carrying it would only
 * make the walks longer.
 */
export function openPanels(
  panels: readonly OpenPanel[] | undefined,
  rowCount: number,
): OpenPanel[] {
  if (!panels?.length) return [];
  const byIndex = new Map<number, number>();
  for (const panel of panels) {
    if (!Number.isFinite(panel.index) || !Number.isFinite(panel.height)) continue;
    const index = Math.trunc(panel.index);
    if (index < 0 || index >= rowCount) continue;
    if (panel.height <= 0) continue;
    byIndex.set(index, panel.height);
  }
  return [...byIndex]
    .map(([index, height]) => ({ index, height }))
    .sort((a, b) => a.index - b.index);
}

/**
 * The top of row `index`, in pixels from the top of the body.
 *
 * A row's own panel sits *below* it, so it does not move its parent — only the
 * panels of earlier rows do. Getting that boundary wrong shifts every open row
 * by its own panel's height, which reads as the table scrolling to the wrong
 * place by exactly the amount you just opened.
 */
export function rowOffset(index: number, rowHeight: number, panels: readonly OpenPanel[]): number {
  let extra = 0;
  for (const panel of panels) {
    if (panel.index >= index) break;
    extra += panel.height;
  }
  return index * rowHeight + extra;
}

/**
 * Which row a scroll position lands in — the inverse of `rowOffset`.
 *
 * A position inside a panel answers with the panel's **parent**, which is what
 * a reader would say: the row at the top of the viewport is the one whose
 * children they are looking at.
 */
export function rowAt(scrollTop: number, rowHeight: number, panels: readonly OpenPanel[]): number {
  if (!(rowHeight > 0)) return 0;
  const top = Math.max(0, Number.isFinite(scrollTop) ? scrollTop : 0);
  let extra = 0;
  for (const panel of panels) {
    const rowTop = panel.index * rowHeight + extra;
    if (top < rowTop) break;
    if (top < rowTop + rowHeight + panel.height) return panel.index;
    extra += panel.height;
  }
  return Math.floor((top - extra) / rowHeight);
}

/**
 * The rows to render, and the two spacers that stand in for the rest.
 *
 * `viewportRows` stays a **count** rather than becoming a height, and that is
 * safe in one direction only: a panel can only make a row taller, so covering
 * that many row slots always covers at least that many rows' worth of
 * viewport. The window can be larger than it needs to be and never smaller,
 * which is the side to be wrong on.
 */
export function rowWindow({
  rowCount,
  rowHeight,
  scrollTop,
  viewportRows,
  overscan,
  panels,
}: RowWindowInput): RowWindow {
  const list = openPanels(panels, rowCount);
  const extra = list.reduce((sum, panel) => sum + panel.height, 0);

  if (!(rowCount > 0) || !(rowHeight > 0)) {
    return { start: 0, end: Math.max(0, rowCount), before: 0, after: 0, total: Math.max(0, extra) };
  }

  const total = rowCount * rowHeight + extra;
  const first = Math.min(rowCount - 1, rowAt(scrollTop, rowHeight, list));
  const start = Math.max(0, first - overscan);
  const end = Math.min(rowCount, start + viewportRows + overscan * 2);

  return {
    start,
    end,
    before: rowOffset(start, rowHeight, list),
    // `rowOffset(end)` counts every panel above the window's last row, so what
    // is left is exactly the rows below it. Never negative, whatever the
    // heights say.
    after: Math.max(0, total - rowOffset(end, rowHeight, list)),
    total,
  };
}
