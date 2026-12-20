import assert from "node:assert/strict";
import test from "node:test";

/**
 * What `Progress` claims that reading it cannot settle.
 *
 * Not the width of the fill — jsdom lays nothing out, and the arithmetic
 * behind it has its own test. What is here is the part a screen reader gets,
 * which is the part the four source treatments had none of: they rendered a
 * `<Progress>` with a percentage in a `<span>` beside it and no name on the
 * bar at all.
 */
import * as React from "react";

import { renderPanel } from "../support/render.tsx";
import { Progress } from "../../src/components/ui/progress.tsx";

test("it is a named progressbar, and the name survives being hidden", () => {
  const view = renderPanel(<Progress label="Import" value={62} delayed={false} />);

  const bar = view.getByRole("progressbar", { name: "Import" });
  assert.equal(bar.getAttribute("aria-valuenow"), "62");
  assert.equal(bar.getAttribute("aria-valuemin"), "0");
  assert.equal(bar.getAttribute("aria-valuemax"), "100");

  const hidden = renderPanel(<Progress label="Import" value={62} labelHidden delayed={false} />);
  // Off the screen, still in the accessibility tree. An unnamed progressbar
  // passes every check that only counts attributes.
  hidden.getByRole("progressbar", { name: "Import" });
});

test("no value means no aria-valuenow, because that is how ARIA says unknown", () => {
  const view = renderPanel(<Progress label="Import" delayed={false} />);

  const bar = view.getByRole("progressbar", { name: "Import" });
  assert.equal(bar.getAttribute("aria-valuenow"), null);
  // And nothing invents a figure to print beside it.
  assert.equal(view.container.textContent?.includes("%"), false);
});

test("the readout rounds inwards, so a running task never reads as finished", () => {
  // 99.6 % — `Math.round`, which both sources used, prints 100 % here.
  const running = renderPanel(<Progress label="Import" value={99.6} delayed={false} />);
  assert.match(running.container.textContent ?? "", /99%/);

  const finished = renderPanel(<Progress label="Import" value={100} delayed={false} />);
  assert.match(finished.container.textContent ?? "", /100%/);
});

test("a ratio readout counts whole things, in the locale's own digits", () => {
  const en = renderPanel(
    <Progress label="Setup" value={3} max={5} readout="ratio" delayed={false} />,
  );
  assert.match(en.container.textContent ?? "", /3 of 5/);
  // The reading a screen reader gets is the same sentence, not a bare digit.
  assert.equal(
    en.getByRole("progressbar", { name: "Setup" }).getAttribute("aria-valuetext"),
    "3 of 5",
  );

  const fa = renderPanel(
    <Progress label="Setup" value={3} max={5} readout="ratio" delayed={false} />,
    { locale: "fa" },
  );
  // Persian digits come from the formatter, never from a `.replace()`.
  assert.match(fa.container.textContent ?? "", /۳ از ۵/);
});

test("nothing to do is not zero done", () => {
  const zero = renderPanel(<Progress label="Import" value={0} delayed={false} />);
  assert.match(zero.container.textContent ?? "", /0%/);
  assert.equal(zero.getByRole("progressbar").getAttribute("aria-valuenow"), "0");

  const nothing = renderPanel(<Progress label="Import" value={0} max={0} delayed={false} />);
  // No percentage exists, so none is printed. "0 of 0 files" is not "0 % of
  // the files", and printing 0 % makes an idle queue look like a stalled job.
  assert.equal(nothing.container.textContent?.includes("%"), false);
  assert.equal(nothing.getByRole("progressbar").getAttribute("aria-valuenow"), null);
});

test("the description is read with the bar rather than found separately", () => {
  const view = renderPanel(
    <Progress label="Import" value={62} description="Sending records." delayed={false} />,
  );

  const bar = view.getByRole("progressbar", { name: "Import" });
  const describedBy = bar.getAttribute("aria-describedby");
  assert.ok(describedBy);
  assert.equal(document.getElementById(describedBy)?.textContent, "Sending records.");
});

test("delayed keeps the box and withholds only the bar", async () => {
  const view = renderPanel(<Progress label="Import" value={62} />);

  // The threshold from `loading-and-feedback`: nothing on screen under 200 ms.
  const root = view.getByRole("progressbar").parentElement;
  assert.ok(root?.className.includes("opacity-0"), "hidden before the threshold");
  // Still laid out, so nothing below it moves when it arrives.
  assert.ok(root?.className.includes("flex"));

  await new Promise((resolve) => setTimeout(resolve, 320));
  assert.ok(root?.className.includes("opacity-100"), "shown after it");
});

/**
 * The `inline` layout, and the half of it that is not geometry.
 *
 * jsdom cannot be asked how wide the rail came out — that was measured in a
 * browser, where a long Persian label left it **0px** before the floor was
 * added. What a test can hold is the shape the arrangement produces and the
 * fact that nothing about the announcement changed with it: the same
 * `role="progressbar"` with the same name, the same reading, one row instead
 * of two.
 */
test("inline puts the label, the rail and the figure on one row", () => {
  const stacked = renderPanel(<Progress label="Import" value={62} delayed={false} />);
  // Two children of the root: the caption line and the rail under it.
  const stackedRoot = stacked.getByRole("progressbar").parentElement;
  assert.equal(stackedRoot?.children.length, 2);
  stacked.unmount();

  const inline = renderPanel(
    <Progress label="Import" value={62} layout="inline" delayed={false} />,
  );
  // One: the row that holds all three.
  const bar = inline.getByRole("progressbar", { name: "Import" });
  const row = bar.parentElement;
  assert.equal(row?.parentElement?.children.length, 1);
  assert.equal(row?.children.length, 3);
  // Reading unchanged — the layout moves a figure, it does not change what the
  // control says it is.
  assert.equal(bar.getAttribute("aria-valuenow"), "62");
  assert.ok((bar.getAttribute("aria-valuetext") ?? "").length > 0);
  inline.unmount();
});

test("an inline label clips rather than wrapping, and keeps the whole of itself", () => {
  // The defect this fixes, stated where it cannot be undone by a tidy-up: a
  // wrapping label is what *takes* the rail on one line. Clipping is only
  // acceptable because the full text stays reachable.
  const long = "A label long enough that it has nowhere to go on one line";
  const view = renderPanel(<Progress label={long} value={62} layout="inline" delayed={false} />);

  const label = view.getByText(long);
  assert.match(label.className, /truncate/);
  assert.equal(label.getAttribute("title"), long);
  view.unmount();
});

test("a stacked label still wraps, because it has its own line", () => {
  const long = "A label long enough that it has nowhere to go on one line";
  const view = renderPanel(<Progress label={long} value={62} delayed={false} />);

  const label = view.getByText(long);
  assert.ok(!/truncate/.test(label.className));
  assert.equal(label.getAttribute("title"), null);
  view.unmount();
});
