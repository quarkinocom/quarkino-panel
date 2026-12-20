import assert from "node:assert/strict";
import test from "node:test";

/**
 * What `sheet.tsx` can be asked in jsdom, which is the structure rather than
 * the layout.
 *
 * None of the geometry is here and none of it can be: whether a divider is
 * drawn depends on how tall the content ended up, and jsdom reports every
 * rectangle as zero. That half is `scroll-overflow.test.ts` for the arithmetic
 * and a browser for the pixels. What a test *can* hold is what the footer
 * arranges, what the summary announces, and that a footer's presence reaches
 * the body at all — the three things an earlier issue changed that a reader of the file
 * cannot settle.
 */
import * as React from "react";

import { renderPanel } from "../support/render.tsx";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetFooter,
  SheetSummary,
  SheetTrigger,
} from "../../src/components/ui/sheet.tsx";

function openSheet(children: React.ReactNode) {
  return renderPanel(
    <Sheet defaultOpen>
      <SheetTrigger>Open</SheetTrigger>
      <SheetContent side="end" title="Filters" closeLabel="Close">
        {children}
      </SheetContent>
    </Sheet>,
  );
}

/**
 * The gap the third block landed on, stated as a test.
 *
 * Handed a summary as a child, `layout="fill"` made it a grid column beside
 * the buttons — three equal columns, one of them a stack of figures. As a slot
 * it is outside the row, and the row holds only what a caller called an action.
 */
test("layout arranges the actions and not the summary above them", async () => {
  const screen = openSheet(
    <SheetFooter
      layout="fill"
      summary={<SheetSummary items={[{ label: "Selected", value: "12" }]} />}
    >
      <button type="button">Clear</button>
      <button type="button">Apply</button>
    </SheetFooter>,
  );

  const dialog = await screen.findByRole("dialog");
  const summary = dialog.querySelector("dl");
  assert.ok(summary, "the summary rendered");

  const row = screen.getByText("Clear").parentElement;
  assert.ok(row);
  assert.match(row.className, /grid-flow-col/);
  // The thing that was wrong: the figures sharing the actions' grid.
  assert.equal(row.contains(summary), false);
  assert.equal(row.children.length, 2);
});

/**
 * The mirror of the test above, and the shape an earlier issue needed: a footer whose only
 * content is the figures.
 *
 * The column has a `gap-3` between its two children, so an action row nobody
 * filled is twelve pixels of nothing under the summary. `false` rather than
 * `undefined` as the child, because that is what `{condition && <Button/>}`
 * actually passes and it is the case a null check would miss.
 */
test("a footer with a summary and no actions draws no row for them", async () => {
  const screen = openSheet(
    <SheetFooter summary={<SheetSummary items={[{ label: "Total", value: "128" }]} />}>
      {false}
    </SheetFooter>,
  );

  const dialog = await screen.findByRole("dialog");
  const list = dialog.querySelector("dl");
  assert.ok(list);
  const footer = list.parentElement!;
  assert.deepEqual(
    Array.from(footer.children).map((node) => node.tagName),
    ["DL"],
  );
});

test("a footer with no summary still arranges its actions", async () => {
  const screen = openSheet(
    <SheetFooter>
      <button type="button">Apply</button>
    </SheetFooter>,
  );

  await screen.findByRole("dialog");
  const row = screen.getByText("Apply").parentElement;
  assert.ok(row);
  assert.match(row.className, /justify-end/);
});

/**
 * The reason `SheetSummary` exists rather than the caller writing divs: the
 * source it was ported from wrote six unrelated strings where there were three
 * pairs, and a screen reader has no way to put them back together.
 */
test("a summary is a description list, pairing each value with its label", async () => {
  const screen = openSheet(
    <SheetFooter
      summary={
        <SheetSummary
          items={[
            { label: "Selected", value: "12" },
            { label: "Total", value: "128", emphasis: true },
          ]}
        />
      }
    >
      <button type="button">Apply</button>
    </SheetFooter>,
  );

  const dialog = await screen.findByRole("dialog");
  const list = dialog.querySelector("dl");
  assert.ok(list);

  const terms = Array.from(list.querySelectorAll("dt")).map((node) => node.textContent);
  const values = Array.from(list.querySelectorAll("dd")).map((node) => node.textContent);
  assert.deepEqual(terms, ["Selected", "Total"]);
  assert.deepEqual(values, ["12", "128"]);

  // Each pair is its own group, which is what makes the association a
  // description list rather than a flat run of six nodes.
  for (const row of list.children) {
    assert.equal(row.querySelectorAll("dt").length, 1);
    assert.equal(row.querySelectorAll("dd").length, 1);
  }
});

test("emphasis marks one row and leaves the others alone", async () => {
  const screen = openSheet(
    <SheetFooter
      summary={
        <SheetSummary
          items={[
            { label: "Selected", value: "12" },
            { label: "Total", value: "128", emphasis: true },
          ]}
        />
      }
    >
      <button type="button">Apply</button>
    </SheetFooter>,
  );

  const dialog = await screen.findByRole("dialog");
  const rows = Array.from(dialog.querySelector("dl")!.children);
  assert.equal(rows.filter((row) => row.className.includes("font-semibold")).length, 1);
  assert.match(rows[1].className, /font-semibold/);
});

/**
 * The body's block-end divider is suppressed by a footer, and the only way to
 * know the two components are talking is to render one without the other.
 *
 * jsdom measures nothing, so neither arrangement draws a line here — what this
 * holds is that `SheetFooter` mounting does not throw, does not warn, and does
 * not leave a `SheetBody` rendered beside it in a different tree. Break the
 * context and this is the test that fails.
 */
test("a body and a footer render as siblings inside one panel", async () => {
  const screen = openSheet(
    <>
      <SheetBody scroll>
        <p>Body</p>
      </SheetBody>
      <SheetFooter>
        <button type="button">Apply</button>
      </SheetFooter>
    </>,
  );

  const dialog = await screen.findByRole("dialog");
  const body = screen.getByText("Body").parentElement;
  const footer = screen.getByText("Apply").parentElement?.parentElement;
  assert.ok(body && footer);
  assert.equal(body.parentElement, footer.parentElement);
  assert.equal(dialog.contains(body), true);
  // No divider without a measurement, in either direction — the classes are a
  // function of the reading, and jsdom's reading is zeros.
  assert.doesNotMatch(body.className, /border-t|border-b/);
});
