import assert from "node:assert/strict";
import test from "node:test";

/**
 * The half of `DataTable`'s windowing that can be silently wrong.
 *
 * jsdom lays nothing out, so a component test cannot be asked where a window
 * ended up — which is why the arithmetic was moved out of the component. The
 * numbers below are the ones measured in Chromium on `/catalog/DataTable`'s
 * `overflow` cell: 4,000 rows at 44px, four rows open at the top holding 896px
 * of panel between them — which showed up as 894px of scroll range appearing
 * and disappearing, the two differing by the panel rows' own borders. The
 * uniform-height version put **Record 2000** at a scroll position where
 * **Record 1979** belongs, and that is the case these tests are written around
 * rather than a tidy round number.
 */
import {
  openPanels,
  rowAt,
  rowOffset,
  rowWindow,
  type OpenPanel,
} from "../../src/components/ui/data-table-window.ts";

/** The catalogue cell's own four, to the half-pixel. */
const MEASURED: OpenPanel[] = [
  { index: 0, height: 225.5 },
  { index: 1, height: 76.5 },
  { index: 2, height: 317.5 },
  { index: 3, height: 276.5 },
];
const MEASURED_TOTAL = 225.5 + 76.5 + 317.5 + 276.5;
const ROW = 44;
const PAGE = 4000;

test("a row's own panel does not move the row it belongs to", () => {
  // The boundary the whole file turns on. A panel sits below its parent, so
  // counting it against that parent would shift every open row down by its own
  // panel's height — which reads as the table jumping by exactly the amount
  // you just opened.
  assert.equal(rowOffset(0, ROW, MEASURED), 0);
  assert.equal(rowOffset(1, ROW, MEASURED), ROW + 225.5);
  assert.equal(rowOffset(2, ROW, MEASURED), 2 * ROW + 225.5 + 76.5);
});

test("a row below every open panel is displaced by all of them", () => {
  assert.equal(rowOffset(1979, ROW, MEASURED), 1979 * ROW + MEASURED_TOTAL);
  // And with nothing open it is the uniform arithmetic it replaced, exactly.
  assert.equal(rowOffset(1979, ROW, []), 1979 * ROW);
});

test("the scroll position the uniform version got wrong resolves to the right row", () => {
  // Measured in Chromium: at scrollTop 88,000 the uniform window put Record
  // 2000 at the top of the viewport and this one puts Record 1979. The
  // displacement is the open panels' height carried down the whole page —
  // 896px of panel is twenty rows and a bit, and the bit is what makes it
  // twenty-one here rather than twenty.
  assert.equal(rowAt(88_000, ROW, MEASURED), 1979);
  assert.equal(rowAt(88_000, ROW, []), 2000);
  assert.equal(2000 - 1979, Math.floor(88_000 / ROW) - Math.floor((88_000 - MEASURED_TOTAL) / ROW));
});

test("a position inside a panel answers with the panel's parent", () => {
  // Row 2 spans 390–434 and its panel runs from there to 751.5. Everything in
  // that band is "the row whose children you are looking at", which is what a
  // reader would say and what keeps the window centred on the right place.
  assert.equal(rowOffset(2, ROW, MEASURED), 390);
  assert.equal(rowAt(390, ROW, MEASURED), 2);
  assert.equal(rowAt(500, ROW, MEASURED), 2);
  assert.equal(rowAt(751, ROW, MEASURED), 2);
  assert.equal(rowAt(752, ROW, MEASURED), 3);
});

test("rowAt inverts rowOffset at every open row and the one after it", () => {
  // The two functions are each other's inverse or the spacers do not add up,
  // and a property held over the whole list catches an off-by-one that any
  // three hand-picked cases would sail past.
  for (const index of [0, 1, 2, 3, 4, 27, 1979, PAGE - 1]) {
    assert.equal(rowAt(rowOffset(index, ROW, MEASURED), ROW, MEASURED), index);
  }
});

test("the spacers and the rendered rows account for every pixel of the scroll range", () => {
  // The property the whole thing exists for: before + what is rendered + after
  // is the height the scrollbar is measuring. When it is not, the scroll range
  // changes as you scroll — which is the 894px that appeared and disappeared
  // in the measurement.
  for (const scrollTop of [0, 500, 1_000, 88_000, 176_000]) {
    const view = rowWindow({
      rowCount: PAGE,
      rowHeight: ROW,
      scrollTop,
      viewportRows: 14,
      overscan: 6,
      panels: MEASURED,
    });
    const rendered = rowOffset(view.end, ROW, MEASURED) - rowOffset(view.start, ROW, MEASURED);
    assert.equal(view.before + rendered + view.after, view.total);
    assert.equal(view.total, PAGE * ROW + MEASURED_TOTAL);
  }
});

test("the last row is reachable, and the spacer below it is nothing", () => {
  const view = rowWindow({
    rowCount: PAGE,
    rowHeight: ROW,
    scrollTop: 10_000_000,
    viewportRows: 14,
    overscan: 6,
    panels: MEASURED,
  });
  assert.equal(view.end, PAGE);
  assert.equal(view.after, 0);
  // Overshooting the end must not window past it either: a start beyond the
  // page would render nothing at all and look like an empty table.
  assert.ok(view.start < PAGE);
  assert.ok(view.start >= 0);
});

test("the window covers the viewport even where a panel is taller than it", () => {
  // A panel of five thousand pixels in a viewport of six hundred. Scrolling to
  // its far end must still render the rows below it — `viewportRows` stays a
  // count, and that is only safe because a panel can make a row taller and
  // never shorter.
  const tall: OpenPanel[] = [{ index: 100, height: 5_000 }];
  const bottomOfPanel = rowOffset(100, ROW, tall) + ROW + 4_900;
  const view = rowWindow({
    rowCount: PAGE,
    rowHeight: ROW,
    scrollTop: bottomOfPanel,
    viewportRows: 14,
    overscan: 6,
    panels: tall,
  });
  assert.equal(rowAt(bottomOfPanel, ROW, tall), 100);
  assert.ok(view.start <= 100);
  // The viewport shows the panel's last 100px and then rows 101 onwards; the
  // window has to reach past them or a fast scroll shows a gap.
  assert.ok(view.end > 100 + 14);
});

test("nothing open is the arithmetic it replaced, to the pixel", () => {
  for (const scrollTop of [0, 431, 88_000]) {
    const view = rowWindow({
      rowCount: PAGE,
      rowHeight: ROW,
      scrollTop,
      viewportRows: 14,
      overscan: 6,
    });
    assert.equal(view.start, Math.max(0, Math.floor(scrollTop / ROW) - 6));
    assert.equal(view.before, view.start * ROW);
    assert.equal(view.after, (PAGE - view.end) * ROW);
    assert.equal(view.total, PAGE * ROW);
  }
});

test("a panel that has never been rendered counts as nothing rather than as a guess", () => {
  // The stated limitation. A caller restoring a saved set can hand this an
  // open row far below the window, and a height of zero is dropped — the
  // scrollbar is short by that panel until the window reaches it, which is a
  // correction in a known direction rather than an estimate wrong in an
  // unknown one.
  assert.deepEqual(openPanels([{ index: 40, height: 0 }], PAGE), []);
  assert.equal(
    rowWindow({
      rowCount: PAGE,
      rowHeight: ROW,
      scrollTop: 0,
      viewportRows: 14,
      overscan: 6,
      panels: [{ index: 40, height: 0 }],
    }).total,
    PAGE * ROW,
  );
});

test("the panel list is sorted, de-duplicated and confined to the page", () => {
  // Every walk in the file assumes all three, so exactly one place enforces
  // them. An unsorted list would make `rowAt` stop at the first index it
  // passed and under-count everything after it — which is silent, and wrong
  // by a different amount at every scroll position.
  assert.deepEqual(
    openPanels(
      [
        { index: 3, height: 10 },
        { index: 1, height: 20 },
        { index: 1, height: 30 },
        { index: -1, height: 40 },
        { index: 9_999, height: 50 },
        { index: 2, height: Number.NaN },
      ],
      PAGE,
    ),
    [
      { index: 1, height: 30 },
      { index: 3, height: 10 },
    ],
  );
});

test("a page with no rows, and a row height of zero, answer rather than divide", () => {
  // Both are reachable: an empty result renders no rows, and `rowHeight` is
  // measured from the DOM, which reports zero for a table that has not been
  // laid out yet. A division here would put NaN into a style attribute and
  // collapse the whole body.
  const empty = rowWindow({
    rowCount: 0,
    rowHeight: ROW,
    scrollTop: 0,
    viewportRows: 14,
    overscan: 6,
    panels: MEASURED,
  });
  assert.deepEqual(empty, { start: 0, end: 0, before: 0, after: 0, total: 0 });

  const unmeasured = rowWindow({
    rowCount: PAGE,
    rowHeight: 0,
    scrollTop: 500,
    viewportRows: 14,
    overscan: 6,
    panels: MEASURED,
  });
  assert.equal(unmeasured.start, 0);
  assert.equal(unmeasured.end, PAGE);
  assert.ok(Number.isFinite(unmeasured.total));
});

test("a negative or nonsensical scroll position lands on the first row", () => {
  assert.equal(rowAt(-500, ROW, MEASURED), 0);
  assert.equal(rowAt(Number.NaN, ROW, MEASURED), 0);
});
