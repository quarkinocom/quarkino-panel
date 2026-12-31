/**
 * The promise the server already keeps, kept for a render too.
 *
 * `DashboardWidget.error` arrives inside a *successful* response, so a resolver
 * that failed degrades its own tile by construction — that is the server's
 * design and this base only has to draw it. The earlier harm is the other half of
 * the same sentence: one wrong field is `undefined.toFixed` inside a render,
 * and React unmounts the whole tree for an uncaught render error. A dashboard
 * that cannot be taken down by a failed *resolution* and can be taken down by a
 * failed *render* has not kept the promise, it has kept half of it.
 *
 * A `check` on the kind catches the shapes somebody predicted. The boundary
 * catches the ones nobody did, which is where a fork's own renderer lives.
 */
import * as React from "react";
import assert from "node:assert/strict";
import test from "node:test";

import { fireEvent, screen } from "@testing-library/react";

import {
  columnsOf,
  DashboardGrid,
  registerBaseWidgetKinds,
} from "../../src/components/ui/dashboard-grid.tsx";
import { clearWidgetKinds, registerWidgetKind } from "../../src/lib/dashboard/registry.ts";
import type { DashboardWidget } from "../../src/lib/dashboard/types.ts";
import { renderPanel } from "../support/render.tsx";

const widget = (over: Partial<DashboardWidget> = {}): DashboardWidget => ({
  key: "a",
  title: "A tile",
  size: "M",
  category: "work",
  kind: "stat",
  error: false,
  data: { value: 1 },
  ...over,
});

test("a renderer that throws degrades its own tile and leaves its neighbours standing", () => {
  clearWidgetKinds();
  registerWidgetKind("stat", { render: () => <span>fine</span> });
  registerWidgetKind("exploding", {
    render: () => {
      throw new Error("a fork's renderer, doing what no check predicted");
    },
  });

  // React logs an uncaught render error even when a boundary catches it. Quiet
  // for the length of this render only, and restored afterwards, so the run's
  // output stays readable without the test pretending nothing happened.
  const error = console.error;
  console.error = () => {};
  try {
    renderPanel(
      <DashboardGrid
        widgets={[
          widget({ key: "good", title: "Still here" }),
          widget({ key: "bad", title: "Broken", kind: "exploding" }),
        ]}
      />,
    );
  } finally {
    console.error = error;
  }

  assert.ok(screen.getByText("fine"), "the neighbouring tile rendered");
  assert.ok(
    screen.getByRole("region", { name: "Broken" }),
    "the broken tile is still a tile, not a hole in the grid",
  );
  assert.ok(screen.getByText(/did not match the shape/i), "and it says so");
});

test("a payload the kind refuses says so without putting the reason on screen", () => {
  clearWidgetKinds();
  registerBaseWidgetKinds();

  renderPanel(<DashboardGrid widgets={[widget({ data: { value: "many" } })]} />);

  assert.ok(screen.getByText(/did not match the shape/i));
  // The reason is a developer's — "expected `value` to be a number" is not a
  // sentence an operator can act on, and it is not translated.
  assert.equal(screen.queryByText(/expected .*value/i), null);
});

test("the tile is named by the operator's rename, not by the server's title", () => {
  clearWidgetKinds();
  registerBaseWidgetKinds();

  renderPanel(
    <DashboardGrid
      widgets={[widget({ title: "Open cases", override: { title: "My open cases" } })]}
    />,
  );

  // An aria-label naming the tile by a title nobody can see names the wrong
  // card out loud, which is the failure a sighted operator never notices.
  assert.ok(screen.getByRole("region", { name: "My open cases" }));
  assert.equal(screen.queryByRole("region", { name: "Open cases" }), null);
});

test("the refresh control sends hard, because the endpoint's default serves the cache", () => {
  clearWidgetKinds();
  registerBaseWidgetKinds();

  const asked: Array<[string, string]> = [];
  renderPanel(
    <DashboardGrid
      widgets={[widget({ key: "a", title: "A tile" })]}
      onRefresh={(key, mode) => asked.push([key, mode])}
    />,
  );

  fireEvent.click(screen.getByRole("button", { name: /refresh a tile/i }));
  // `refresh` defaults to `soft` on both endpoints, and soft serves the cache.
  // A button that took the default would re-render the tile, leave `cachedAt`
  // where it was, and tell the operator nothing changed — by doing nothing.
  assert.deepEqual(asked, [["a", "hard"]]);
});

test("the window is stated even where it cannot be changed, and absent where there is none", () => {
  clearWidgetKinds();
  registerBaseWidgetKinds();

  const stated = renderPanel(<DashboardGrid widgets={[widget()]} range={7} />);
  assert.ok(
    screen.getByText(/last 7 days/i),
    "a fork with no range parameter still says which window",
  );
  assert.equal(
    screen.queryByRole("group", { name: /time window/i }),
    null,
    "and is not offered a control that would do nothing",
  );
  stated.unmount();

  renderPanel(<DashboardGrid widgets={[widget()]} range={30} onRangeChange={() => {}} />);
  const group = screen.getByRole("group", { name: /time window/i });
  assert.ok(group);
  // The current window is pressed, not merely styled: `aria-pressed` is the
  // only route to "which one am I looking at" for anyone not seeing the border.
  const current = screen.getByRole("button", { name: /last 30 days/i });
  assert.equal(current.getAttribute("aria-pressed"), "true");
});

test("a dashboard with no range says nothing about a window rather than inventing one", () => {
  clearWidgetKinds();
  registerBaseWidgetKinds();
  renderPanel(<DashboardGrid widgets={[widget()]} />);
  assert.equal(screen.queryByText(/last .* days/i), null);
});

test("an arrange action announces what happened, in one region and not two", () => {
  clearWidgetKinds();
  registerBaseWidgetKinds();

  let action: { key: string; values?: Record<string, string | number> } | undefined;
  const view = renderPanel(
    <DashboardGrid
      widgets={[widget({ key: "a", title: "Open cases" }), widget({ key: "b", title: "Later" })]}
      onChange={(_next, next) => {
        action = next;
      }}
    />,
  );

  fireEvent.click(screen.getByRole("button", { name: /move open cases later/i }));
  // A key and its values, never a sentence: a sentence built in the component
  // would be an English one.
  assert.deepEqual(action, { key: "moved-later", values: { widget: "Open cases" } });

  const regions = view.container.querySelectorAll("[aria-live]");
  assert.equal(regions.length, 1, "two polite regions arrive in whichever order the browser picks");
  view.unmount();

  renderPanel(
    <DashboardGrid
      widgets={[widget({ key: "a", title: "Open cases" })]}
      announcement={{ key: "arrange-failed", nonce: 1 }}
    />,
  );
  assert.ok(screen.getByText(/was not saved/i), "the caller's outcome lands in the same region");
});

test("money is an integer in minor units, and rendering it literally is out by two orders", () => {
  clearWidgetKinds();
  registerBaseWidgetKinds();
  const view = renderPanel(
    <DashboardGrid widgets={[widget({ data: { value: 123456, currency: "USD" } })]} />,
  );
  // Read through `textContent` rather than `getByText`: `NumberValue` puts the
  // symbol and the digits in separate nodes, so the string a person sees is not
  // inside any one element and a text query cannot find it.
  const text = view.container.textContent ?? "";
  // 123,456 is not a number nobody would act on — that is what makes it worse
  // than an error.
  assert.ok(text.includes("1,234.56"), text);
  assert.equal(text.includes("123,456"), false, text);
});

test("`new` is a count and anything else is a comparison, and neither is coloured by its sign", () => {
  clearWidgetKinds();
  registerBaseWidgetKinds();

  const count = renderPanel(
    <DashboardGrid widgets={[widget({ data: { value: 4, delta: 2, deltaLabel: "new" } })]} />,
  );
  // `+2 new` would claim two *more* unread items than last month. The number
  // means two unread items, so no sign and no arrow.
  assert.ok(count.container.textContent?.includes("new"));
  assert.equal(count.container.textContent?.includes("↑"), false);
  count.unmount();

  const view = renderPanel(
    <DashboardGrid
      widgets={[widget({ data: { value: 128, delta: -12, deltaLabel: "vs previous 30d" } })]}
    />,
  );
  assert.ok(view.container.textContent?.includes("\u2193"), "the direction is a glyph");

  // Up is not good and down is not bad — a rise in refunds is the opposite, and
  // nothing here knows which metric it is holding. Whatever paints the delta
  // must be the same colour the caption is.
  const delta = [...view.container.querySelectorAll("span")].find((el) =>
    el.textContent?.includes("vs previous 30d"),
  );
  assert.ok(delta);
  assert.match(delta.className, /text-foreground-muted/);
  assert.equal(/text-(success|danger|warning)/.test(delta.className), false);
});

test("a row with no value shows an em dash, which does not look like a blank one", () => {
  clearWidgetKinds();
  registerBaseWidgetKinds();
  const view = renderPanel(
    <DashboardGrid
      widgets={[
        widget({
          kind: "list",
          data: {
            items: [
              { label: "North", value: 48 },
              { label: "East", value: null },
            ],
          },
        }),
      ]}
    />,
  );
  // "We have no value for this" and "this is blank" must not look the same: an
  // empty right-hand column reads as a rendering fault rather than an absence.
  assert.ok(view.container.textContent?.includes("\u2014"), view.container.textContent ?? "");
});

test("clearing the registry and registering again actually registers again", () => {
  // `clearWidgetKinds` exists so a test can start from an empty registry, and a
  // module-level `registered` latch beside the registry made that a one-way
  // door: the latch stayed true, the re-registration became a no-op, and every
  // card on the page said "No renderer registered for stat" while the tests
  // passed — because they were asserting on names and controls, which need no
  // renderer. The latch is gone; this is the assertion that would have caught
  // it, and it only works because it reads a figure.
  clearWidgetKinds();
  registerBaseWidgetKinds();
  clearWidgetKinds();
  registerBaseWidgetKinds();

  const view = renderPanel(<DashboardGrid widgets={[widget({ data: { value: 42 } })]} />);
  assert.ok(view.container.textContent?.includes("42"));
  assert.equal(view.container.textContent?.includes("No renderer"), false);
});

test("a board that says its age once leaves each card without its own, and keeps the retry", () => {
  clearWidgetKinds();
  registerBaseWidgetKinds();

  const asked: string[] = [];
  renderPanel(
    <DashboardGrid
      freshness="board"
      widgets={[
        widget({ key: "a", title: "A tile", cachedAt: "2026-12-21T09:40:00.000Z", stale: true }),
        widget({ key: "b", title: "B tile", data: null, error: true }),
      ]}
      onRefresh={(key) => asked.push(key)}
    />,
  );

  assert.equal(screen.queryByRole("button", { name: /refresh a tile/i }), null);
  assert.equal(screen.queryByText(/Cached/), null);
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  assert.deepEqual(asked, ["b"]);
});

test("the last card of a row takes what the next one leaves, and the last row is as it was", () => {
  const spans = (...sizes: ("S" | "M" | "L" | "XL")[]) =>
    columnsOf(sizes.map((size) => ({ size })));
  assert.deepEqual(spans("M", "M", "S", "S", "S", "M"), [6, 6, 3, 3, 6, 6]);
  assert.deepEqual(spans("L", "XL", "S"), [12, 12, 3]);
  assert.deepEqual(spans("S", "S", "S", "S"), [3, 3, 3, 3]);
  assert.deepEqual(spans(), []);
});
