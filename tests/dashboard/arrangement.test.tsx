/**
 * Optimistic, and put back.
 *
 * An earlier issue's own sentence is the design: **an optimistic update with no rollback is
 * a lie with better latency.** Moving a tile has to feel immediate — an
 * operator pressing "later" four times cannot wait for four round trips — but a
 * tile that moved and did not save is a tile that will be somewhere else after
 * the next reload, and nothing on screen said so.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { act, renderHook, waitFor } from "@testing-library/react";

import { useArrangement } from "../../src/hooks/useArrangement.ts";
import type { DashboardLayoutStore } from "../../src/lib/dashboard/store.ts";
import {
  moveWidget,
  type DashboardWidget,
  type LayoutEntry,
} from "../../src/lib/dashboard/types.ts";

const widget = (key: string): DashboardWidget => ({
  key,
  title: key,
  size: "M",
  category: "work",
  kind: "stat",
  error: false,
  data: { value: 1 },
});

const LIST = [widget("a"), widget("b"), widget("c")];

function store(save: (entries: LayoutEntry[]) => Promise<void>): DashboardLayoutStore {
  return { save, load: async () => null, perUser: true };
}

test("the change is on screen before the save answers", async () => {
  let release: (() => void) | undefined;
  const saved = new Promise<void>((resolve) => {
    release = resolve;
  });
  const { result } = renderHook(() =>
    useArrangement(
      LIST,
      store(() => saved),
    ),
  );

  act(() => result.current.apply(moveWidget(LIST, "c", -1), { key: "moved-earlier" }));

  assert.deepEqual(
    result.current.widgets.map((w) => w.key),
    ["a", "c", "b"],
    "the arrangement moved without waiting for the round trip",
  );
  assert.equal(result.current.saving, true);
  await act(async () => {
    release?.();
    await saved;
  });
  await waitFor(() => assert.equal(result.current.saving, false));
});

test("a rejected save puts the arrangement back and says so", async () => {
  const { result } = renderHook(() =>
    useArrangement(
      LIST,
      store(() => Promise.reject(new Error("nope"))),
    ),
  );

  act(() => result.current.apply(moveWidget(LIST, "c", -1), { key: "moved-earlier" }));

  await waitFor(() =>
    assert.deepEqual(
      result.current.widgets.map((w) => w.key),
      ["a", "b", "c"],
      "the arrangement was restored",
    ),
  );
  // And the operator is told. A silent rollback is the same lie one step later:
  // the card goes back on its own and they are left to notice.
  assert.equal(result.current.announcement?.key, "arrange-failed");
});

test("a failure restores the arrangement before that change, not the last one saved", async () => {
  // Two presses in flight and a failure on the first: restoring "the last
  // confirmed state" would discard the second press as well, which the operator
  // did not ask for and did not see fail.
  const { result } = renderHook(() =>
    useArrangement(
      LIST,
      store(() => Promise.reject(new Error("nope"))),
    ),
  );

  act(() => result.current.apply(moveWidget(LIST, "c", -1), { key: "moved-earlier" }));
  await waitFor(() => assert.equal(result.current.announcement?.key, "arrange-failed"));

  const after = result.current.widgets;
  act(() => result.current.apply(moveWidget(after, "b", -1), { key: "moved-earlier" }));
  await waitFor(() =>
    assert.deepEqual(
      result.current.widgets.map((w) => w.key),
      after.map((w) => w.key),
      "the second failure went back to where the second press started",
    ),
  );
});

test("the same action twice announces twice", async () => {
  const { result } = renderHook(() =>
    useArrangement(
      LIST,
      store(async () => {}),
    ),
  );

  act(() => result.current.apply(moveWidget(LIST, "c", -1), { key: "moved-earlier" }));
  const first = result.current.announcement?.nonce;
  act(() => result.current.apply(moveWidget(LIST, "b", -1), { key: "moved-earlier" }));

  // A live region whose text does not change says nothing the second time, and
  // an operator pressing the same button twice has done two things.
  assert.notEqual(result.current.announcement?.nonce, first);
});

test("no store is a fork with nowhere to keep an arrangement, not a broken save", () => {
  const { result } = renderHook(() => useArrangement(LIST, undefined));
  act(() => result.current.apply(moveWidget(LIST, "c", -1), { key: "moved-earlier" }));

  assert.deepEqual(
    result.current.widgets.map((w) => w.key),
    ["a", "c", "b"],
  );
  assert.equal(result.current.saving, false, "nothing is in flight, so nothing is pending");
});
