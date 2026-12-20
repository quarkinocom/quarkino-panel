/**
 * The window model, where the failures are least visible in a screenshot.
 *
 * `window-manager` names its own review questions, and most of them are about
 * state rather than pixels: does the cap hold, does raising a window stay
 * inside its band, does a layout saved on a large display open on a laptop,
 * does focus go somewhere real when a window closes. Every one of those is a
 * pure function here, which is the only way any of them gets checked at all.
 */
import test from "node:test";
import assert from "node:assert/strict";

import {
  MAX_WINDOWS,
  MIN_WINDOW_SIZE,
  Z_SLOTS,
  clampAll,
  clampGeometry,
  closeWindow,
  cycleFocus,
  emptyWindows,
  focusWindow,
  minimisedWindows,
  moveWindow,
  openWindow,
  resizeWindow,
  setMaximised,
  setMinimised,
  snapWindow,
  stackingOrder,
  type WindowsState,
} from "../../src/lib/windows/store.ts";

const viewport = { width: 1280, height: 800 };

const win = (id: string) => ({
  id,
  title: id,
  inlineStart: 40,
  top: 40,
  width: 480,
  height: 320,
});

function open(ids: string[]): WindowsState {
  return ids.reduce((state, id) => openWindow(state, win(id)), emptyWindows);
}

test("the cap is enforced rather than honoured", () => {
  // An operator who opens thirty log streams has made a mistake the interface
  // should prevent.
  const ids = Array.from({ length: MAX_WINDOWS + 3 }, (_, i) => `w${i}`);
  const state = open(ids);
  assert.equal(state.windows.length, MAX_WINDOWS);
});

test("re-opening an id focuses that window rather than making a second", () => {
  // Two windows of one thing is how a duplicate connection gets opened without
  // anybody noticing.
  let state = open(["a", "b"]);
  state = openWindow(state, win("a"));
  assert.equal(state.windows.length, 2);
  assert.equal(state.focusedId, "a");
  assert.equal(stackingOrder(state).at(-1)?.id, "a");
});

test("re-opening a minimised window brings it back", () => {
  let state = setMinimised(open(["a", "b"]), "a", true);
  state = openWindow(state, win("a"));
  assert.equal(state.windows.find((w) => w.id === "a")?.minimised, false);
  assert.equal(state.focusedId, "a");
});

test("focusing raises, and offsets never walk out of the band", () => {
  let state = open(["a", "b", "c"]);
  // A few hundred raises is a long session, not a stress test.
  for (let i = 0; i < 500; i += 1) {
    state = focusWindow(state, i % 2 ? "a" : "b");
  }
  const highest = Math.max(...state.windows.map((w) => w.offset));
  assert.ok(
    highest < Z_SLOTS,
    `offset ${highest} would land a window in the modal band — a window painting over a dialog after a long session`,
  );
  // Re-packing keeps the relative order.
  assert.deepEqual(
    stackingOrder(state).map((w) => w.offset),
    [0, 1, 2],
  );
});

test("closing hands focus to the next window, not to nothing", () => {
  const state = closeWindow(open(["a", "b", "c"]), "c");
  // A focusedId pointing at a window that no longer exists is how a keyboard
  // user ends up pressing shortcuts into thin air.
  assert.ok(state.focusedId && state.windows.some((w) => w.id === state.focusedId));
  assert.equal(closeWindow(open(["a"]), "a").focusedId, null);
});

test("minimising hands focus on too, and the window stays somewhere visible", () => {
  const state = setMinimised(open(["a", "b"]), "b", true);
  assert.equal(state.focusedId, "a");
  // A window that vanishes when minimised is one the operator has lost, and
  // they will open a second.
  assert.deepEqual(
    minimisedWindows(state).map((w) => w.id),
    ["b"],
  );
  assert.equal(state.windows.length, 2);
});

test("cycling skips minimised windows and wraps", () => {
  const state = setMinimised(open(["a", "b", "c"]), "b", true);
  // Focusing something the operator cannot see is worse than not cycling.
  const next = cycleFocus({ ...state, focusedId: "a" }, 1);
  assert.equal(next.focusedId, "c");
  assert.equal(cycleFocus(next, 1).focusedId, "a", "a cycle that stops at the end is a list");
  assert.equal(cycleFocus({ ...state, focusedId: "a" }, -1).focusedId, "c");
});

test("maximising un-minimises, because the two cannot both be true", () => {
  const state = setMaximised(setMinimised(open(["a"]), "a", true), "a", true);
  const a = state.windows[0];
  assert.equal(a.maximised, true);
  assert.equal(a.minimised, false);
});

test("a layout saved on a large display opens on a laptop", () => {
  // The skill's own review question. Size is capped before position is
  // clamped: a 3000px-wide window moved into view is just as unusable.
  const saved: WindowsState = {
    focusedId: "a",
    windows: [
      {
        ...win("a"),
        inlineStart: 2200,
        top: 1300,
        width: 1800,
        height: 1200,
        minimised: false,
        maximised: false,
        offset: 0,
      },
    ],
  };
  const [restored] = clampAll(saved, viewport).windows;
  assert.ok(restored.width <= viewport.width);
  assert.ok(restored.height <= viewport.height);
  // The far edge, not a sliver of the near one: a 1280px window at x=1256 is
  // on screen by 24 pixels, which is off-screen to the person looking at it.
  assert.ok(
    restored.inlineStart + restored.width <= viewport.width,
    "restored window runs off the end of the viewport",
  );
  assert.ok(restored.top + restored.height <= viewport.height);
});

test("a window can never be dragged out of reach", () => {
  let state = open(["a"]);
  state = moveWindow(state, "a", { inlineStart: -9999, top: -9999 }, viewport);
  assert.deepEqual(
    [state.windows[0].inlineStart, state.windows[0].top],
    [0, 0],
    "a title bar above the top cannot be grabbed back by any pointer",
  );
  state = moveWindow(state, "a", { inlineStart: 99999, top: 99999 }, viewport);
  const dragged = state.windows[0];
  assert.equal(dragged.inlineStart + dragged.width, viewport.width, "stops at the far edge");
  assert.equal(dragged.top + dragged.height, viewport.height);
});

test("resizing floors at the minimum and caps at the viewport", () => {
  let state = resizeWindow(open(["a"]), "a", { width: -9999, height: -9999 }, viewport);
  assert.deepEqual(
    [state.windows[0].width, state.windows[0].height],
    [MIN_WINDOW_SIZE.width, MIN_WINDOW_SIZE.height],
  );
  state = resizeWindow(state, "a", { width: 99999, height: 99999 }, viewport);
  assert.deepEqual(
    [state.windows[0].width, state.windows[0].height],
    [viewport.width, viewport.height],
  );
});

test("snapping is by edge, so it needs no direction branch", () => {
  // `start` and `end` rather than left and right: the same value mirrors
  // because the geometry is measured from the inline start.
  const start = snapWindow(open(["a"]), "a", "start", viewport).windows[0];
  assert.deepEqual([start.inlineStart, start.width, start.height], [0, 640, 800]);
  const end = snapWindow(open(["a"]), "a", "end", viewport).windows[0];
  assert.deepEqual([end.inlineStart, end.width], [640, 640]);
  const quadrant = snapWindow(open(["a"]), "a", "end-bottom", viewport).windows[0];
  assert.deepEqual(
    [quadrant.inlineStart, quadrant.top, quadrant.width, quadrant.height],
    [640, 400, 640, 400],
  );
});

test("a clamp on an empty viewport does not produce a negative size", () => {
  // A window opened while the viewport is being measured, which happens on the
  // first paint more often than it looks.
  const clamped = clampGeometry(
    { inlineStart: 10, top: 10, width: 480, height: 320 },
    { width: 0, height: 0 },
  );
  assert.ok(clamped.width >= 0 && clamped.height >= 0);
  assert.equal(clamped.inlineStart, 0);
});
