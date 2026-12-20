/**
 * The dashboard's arrangement and its five states.
 *
 * `analytics` says the panel reports and does not compute, so most of a
 * dashboard is rendering a payload correctly — and the part that can be wrong
 * is which of the five states a tile is in. `ux` names the specific mistake:
 * a `stat` of zero is a measurement and a `list` of nothing is an absence, and
 * a single falsy check calls both empty, which makes a working system look
 * broken.
 */
import test from "node:test";
import assert from "node:assert/strict";

import {
  DASHBOARD_RANGES,
  DEFAULT_DASHBOARD_RANGE,
  LAYOUT_MAX_WIDGETS,
  clampRange,
  addWidget,
  displayColour,
  displayTitle,
  layoutOf,
  moveWidget,
  removeWidget,
  overrideWidget,
  resizeWidget,
  type DashboardWidget,
  type WidgetCatalogEntry,
} from "../../src/lib/dashboard/types.ts";
import {
  clearWidgetKinds,
  registerWidgetKind,
  registeredWidgetKinds,
  widgetPayloadProblem,
  widgetState,
} from "../../src/lib/dashboard/registry.ts";

const render = (() => null) as never;

const widget = (over: Partial<DashboardWidget> = {}): DashboardWidget => ({
  key: "a",
  title: "A",
  size: "M",
  category: "general",
  kind: "stat",
  error: false,
  data: { value: 7 },
  ...over,
});

function withKinds() {
  clearWidgetKinds();
  registerWidgetKind("stat", {
    render,
    // Zero is an answer. A widget reporting "0 open cases" is working.
    isEmpty: (w) => w.data?.value === undefined || w.data?.value === null,
  });
  registerWidgetKind("list", {
    render,
    isEmpty: (w) => !Array.isArray(w.data?.items) || (w.data.items as unknown[]).length === 0,
  });
}

test("a failing widget is an error, not an empty one", () => {
  withKinds();
  // `error` arrives inside a *successful* response — the resolver failed for
  // this tile alone. Rendering it as empty would tell the operator there is
  // nothing there, which is a different and wrong fact.
  assert.equal(widgetState(widget({ error: true, data: null })), "error");
  assert.equal(widgetState(widget({ error: true, data: { value: 7 } })), "error");
});

test("no data yet is loading; data that resolved to nothing is empty", () => {
  withKinds();
  assert.equal(widgetState(widget({ data: null })), "loading");
  assert.equal(widgetState(widget({ data: undefined })), "loading");
  assert.equal(widgetState(widget({ kind: "list", data: { items: [] } })), "empty");
  assert.equal(widgetState(widget({ kind: "list", data: { items: [1] } })), "ready");
});

test("zero is a measurement, not an absence", () => {
  withKinds();
  // The distinction `ux` is emphatic about, made once here rather than per
  // kind — a stat of 0 renders its zero.
  assert.equal(widgetState(widget({ data: { value: 0 } })), "ready");
  assert.equal(widgetState(widget({ data: {} })), "empty");
});

test("a kind nothing registered renders rather than hides", () => {
  clearWidgetKinds();
  // A fork's own kind that has not been registered yet should show its tile,
  // not silently vanish from a dashboard the operator arranged.
  assert.equal(widgetState(widget({ kind: "flamegraph" })), "ready");
});

test("registering a kind twice is refused unless it is meant", () => {
  clearWidgetKinds();
  registerWidgetKind("stat", { render });
  assert.throws(() => registerWidgetKind("stat", { render }), /already registered/);
  registerWidgetKind("stat", { render }, { replace: true });
  assert.deepEqual(registeredWidgetKinds(), ["stat"]);
});

test("moving stops at the ends rather than wrapping", () => {
  const list = [widget({ key: "a" }), widget({ key: "b" }), widget({ key: "c" })];
  assert.deepEqual(
    moveWidget(list, "b", -1).map((w) => w.key),
    ["b", "a", "c"],
  );
  assert.deepEqual(
    moveWidget(list, "b", 1).map((w) => w.key),
    ["a", "c", "b"],
  );
  // Wrapping would move a widget the opposite way from the button pressed.
  assert.deepEqual(
    moveWidget(list, "a", -1).map((w) => w.key),
    ["a", "b", "c"],
  );
  assert.deepEqual(
    moveWidget(list, "c", 1).map((w) => w.key),
    ["a", "b", "c"],
  );
});

test("adding the same widget twice adds it once", () => {
  const entry: WidgetCatalogEntry = {
    key: "b",
    title: "B",
    category: "general",
    kind: "stat",
    sizes: ["S", "M"],
    defaultSize: "S",
  };
  const once = addWidget([widget({ key: "a" })], entry);
  // Two tiles of one widget is two resolutions of the same query, and the
  // operator meant "put that on my dashboard", not "twice".
  assert.deepEqual(
    addWidget(once, entry).map((w) => w.key),
    ["a", "b"],
  );
  assert.equal(once[1].size, "S", "did not take the catalogue's default size");
  assert.equal(once[1].data, null, "a new tile is loading, not empty");
});

test("the layout sent back is what the endpoint takes, overrides included", () => {
  // This test used to assert `{ key, size, config }` and pass, which is how
  // a defect survived: it was written from the implementation rather than from the
  // contract, and its own name stated the wrong contract as a fact. The
  // endpoint requires `widgetKey`, and accepts the operator's `title` and
  // `color` — see `tests/contract/dashboard-layout.test.ts`, which reads that
  // out of the spec instead of trusting either of us.
  const list = resizeWidget([widget({ key: "a" }), widget({ key: "b" })], "b", "XL");
  assert.deepEqual(layoutOf(list), [
    { widgetKey: "a", size: "M", config: {} },
    { widgetKey: "b", size: "XL", config: {} },
  ]);
  assert.deepEqual(
    removeWidget(list, "a").map((w) => w.key),
    ["b"],
  );
});

test("a rename is an override, and the resolved title is never sent back as one", () => {
  const list = [widget({ key: "a", title: "Open cases" })];

  // The trap this whole pair exists for: `title` on the response is the
  // server's resolved text and `title` on the request is the operator's
  // override. Round-tripping the first into the second freezes today's default
  // on to this operator for ever — the server improves the wording next month
  // and they alone never see it.
  assert.equal("title" in layoutOf(list)[0], false);

  const renamed = overrideWidget(list, "a", { title: "My cases" });
  assert.equal(displayTitle(renamed[0]), "My cases");
  assert.equal(renamed[0].title, "Open cases", "the server's value is kept, not overwritten");
  assert.equal(layoutOf(renamed)[0].title, "My cases");

  // Null clears it, and is not the same as absent: absent means "I never
  // renamed this", null means "stop using my rename".
  const cleared = overrideWidget(renamed, "a", { title: null });
  assert.equal(displayTitle(cleared[0]), "Open cases");
  assert.equal(layoutOf(cleared)[0].title, null);
});

test("colour follows the same rule, and the resolved one is displayed until overridden", () => {
  const list = [widget({ key: "a", color: "#112233" })];
  assert.equal(displayColour(list[0]), "#112233");
  assert.equal("color" in layoutOf(list)[0], false);

  const recoloured = overrideWidget(list, "a", { color: "#3366ff" });
  assert.equal(displayColour(recoloured[0]), "#3366ff");
  assert.equal(layoutOf(recoloured)[0].color, "#3366ff");

  assert.equal(displayColour(overrideWidget(recoloured, "a", { color: null })[0]), null);
});

test("the arrangement stops at the contract's cap rather than building an unsavable one", () => {
  // `maxItems: 40` on the body. A 41st tile would make the endpoint refuse the
  // whole arrangement, losing the other forty with it. Saying so to the
  // operator before they hit it is an earlier issue; not building it is this function's.
  const full = Array.from({ length: LAYOUT_MAX_WIDGETS }, (_, i) => widget({ key: `w${i}` }));
  const entry: WidgetCatalogEntry = {
    key: "one-more",
    title: "One more",
    category: "operations",
    kind: "stat",
    sizes: ["S"],
    defaultSize: "S",
  };
  assert.equal(addWidget(full, entry).length, LAYOUT_MAX_WIDGETS);
  assert.equal(addWidget(full.slice(0, -1), entry).length, LAYOUT_MAX_WIDGETS);
});

test("a payload that does not match its kind is invalid, not empty and not ready", () => {
  clearWidgetKinds();
  registerWidgetKind("stat", {
    render,
    isEmpty: (w) => w.data?.value === undefined,
    check: (data) =>
      typeof data?.value === "number" || data?.value === undefined ? null : "value is not a number",
  });

  assert.equal(widgetState(widget({ kind: "stat", data: { value: 12 } })), "ready");
  assert.equal(widgetState(widget({ kind: "stat", data: { value: "many" } })), "invalid");

  // The order matters and is the reason `check` runs first: `isEmpty` reads the
  // payload's own fields, so a payload it cannot read would be reported as
  // *empty* — a tile calmly saying "nothing to report" about data that arrived
  // and was wrong. Emptiness is a claim about a working resolution.
  assert.equal(widgetState(widget({ kind: "stat", data: {} })), "empty");
});

test("the reason a payload was refused is a developer's, and is kept apart from the state", () => {
  clearWidgetKinds();
  registerWidgetKind("stat", { render, check: () => "value is not a number" });

  assert.equal(
    widgetPayloadProblem(widget({ kind: "stat", data: { value: "x" } })),
    "value is not a number",
  );
  // Nothing to say about a widget whose resolver failed or has not resolved:
  // there is no payload to refuse, and a reason invented for one would be a
  // second explanation competing with the server's own.
  assert.equal(widgetPayloadProblem(widget({ kind: "stat", error: true })), null);
  assert.equal(widgetPayloadProblem(widget({ kind: "stat", data: null })), null);
});

test("a kind with no check is drawn, not refused", () => {
  clearWidgetKinds();
  registerWidgetKind("flamegraph", { render });
  // A fork's kind brings its own check or brings none, and bringing none is the
  // fork's decision rather than this base refusing to draw what it cannot vet.
  assert.equal(widgetState(widget({ kind: "flamegraph", data: { frames: [] } })), "ready");
  assert.equal(widgetPayloadProblem(widget({ kind: "flamegraph", data: {} })), null);
});

test("the range is the endpoint's three values, and anything else is the server's clamp", () => {
  // `enum: [7, 30, 90]`, default 30, "out-of-range clamps to 30". Applied here
  // as well as there, because clamping only server-side is what makes a figure
  // dishonest: the request says 45, the response is thirty days of data, and
  // the control still reads 45.
  assert.equal(clampRange(7), 7);
  assert.equal(clampRange(90), 90);
  assert.equal(clampRange(45), DEFAULT_DASHBOARD_RANGE);
  assert.equal(clampRange("30"), DEFAULT_DASHBOARD_RANGE, "a string is not the number 30");
  assert.equal(clampRange(undefined), DEFAULT_DASHBOARD_RANGE);
  assert.deepEqual([...DASHBOARD_RANGES], [7, 30, 90]);
});
