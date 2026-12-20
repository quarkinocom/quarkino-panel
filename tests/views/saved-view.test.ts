/**
 * What a view captures, what it restores, and when it counts as modified.
 *
 * The third is the one worth testing hardest. An "unsaved changes" indicator
 * that lights up because somebody scrolled to page two is an indicator nobody
 * reads, and one nobody reads costs more than not having it — they stop
 * believing the save button means anything.
 */
import test from "node:test";
import assert from "node:assert/strict";

import {
  captureView,
  isViewDirty,
  restoreView,
  type SavedView,
} from "../../src/lib/views/saved-view.ts";
import type { ListQuery } from "../../src/lib/api/list-query.ts";

const query: ListQuery = {
  page: 1,
  pageSize: 25,
  search: "north",
  sort: [{ field: "name", dir: "asc" }],
  filters: { status: "active" },
  range: { from: "2026-01-01" },
};

const view = (over: Partial<SavedView> = {}): SavedView => ({
  id: "view_1",
  resource: "records",
  name: "Mine",
  state: captureView(query, { hidden: ["amount"] }),
  scope: "PRIVATE",
  isDefault: false,
  mine: true,
  ...over,
});

test("a view captures the question and not the page", () => {
  const state = captureView(query);
  assert.equal("page" in state, false);
  // An operator who paged to 3 and came back tomorrow wants the view, not page
  // 3 of it — whose contents have changed overnight anyway.
  assert.deepEqual(captureView({ ...query, page: 7 }), state);
});

test("an empty part is absent rather than empty", () => {
  // `{ filters: {} }` and no filters are the same question, and a view that
  // stored the difference would compare unequal to itself.
  const state = captureView({ page: 1, pageSize: 25, search: "  ", filters: {}, range: {} });
  assert.deepEqual(state, { pageSize: 25 });
});

test("restoring always lands on page 1", () => {
  const { query: restored, columns } = restoreView(view(), { pageSize: 10 });
  assert.equal(restored.page, 1);
  assert.equal(restored.pageSize, 25, "the view's own page size wins over the default");
  assert.equal(restored.search, "north");
  assert.deepEqual(restored.sort, [{ field: "name", dir: "asc" }]);
  assert.deepEqual(restored.filters, { status: "active" });
  assert.deepEqual(columns, { hidden: ["amount"] });
});

test("a view with no page size falls back to the screen's", () => {
  const bare = view({ state: { search: "x" } });
  assert.equal(restoreView(bare, { pageSize: 10 }).query.pageSize, 10);
});

test("paging does not make a view dirty", () => {
  // The failure this exists to prevent: an indicator that is always on.
  assert.equal(isViewDirty(view(), { ...query, page: 4 }, { hidden: ["amount"] }), false);
});

test("changing the question does", () => {
  const saved = view();
  const columns = { hidden: ["amount"] };
  assert.equal(isViewDirty(saved, { ...query, search: "south" }, columns), true);
  assert.equal(isViewDirty(saved, { ...query, filters: {} }, columns), true);
  assert.equal(isViewDirty(saved, { ...query, sort: undefined }, columns), true);
  assert.equal(isViewDirty(saved, { ...query, range: {} }, columns), true);
  assert.equal(isViewDirty(saved, { ...query, pageSize: 50 }, columns), true);
});

test("rearranging columns makes a view dirty, because a view restores them", () => {
  assert.equal(isViewDirty(view(), query, { hidden: [] }), true);
  assert.equal(isViewDirty(view(), query, { hidden: ["amount"], order: ["name"] }), true);
});

test("the same question assembled in a different order is the same question", () => {
  // A filter set built by clicking chips in another order must compare equal,
  // or a view is dirty the moment somebody re-applies exactly what it stored.
  const saved = view({
    state: captureView({ ...query, filters: { status: "active", region: "n" } }),
  });
  assert.equal(isViewDirty(saved, { ...query, filters: { region: "n", status: "active" } }), false);
});
