import assert from "node:assert/strict";
import { test } from "node:test";

import { groupOf, moveOverItem, moveToGroup, moveWithinGroup } from "@/lib/sortable/groups";

const BOARD = { todo: ["a", "b", "c"], doing: ["d"], done: [] as string[] };

test("an item moves to the end of another group by default", () => {
  const move = moveToGroup(BOARD, "b", "doing");
  assert.deepEqual(move?.groups, { todo: ["a", "c"], doing: ["d", "b"], done: [] });
  assert.equal(move?.group, "doing");
  assert.equal(move?.position, 2);
  assert.equal(move?.total, 2);
});

test("an empty group takes an item, and a past-the-end index is the end", () => {
  assert.deepEqual(moveToGroup(BOARD, "a", "done")?.groups.done, ["a"]);
  assert.equal(moveToGroup(BOARD, "a", "doing", 99)?.position, 2);
  assert.equal(moveToGroup(BOARD, "a", "doing", -4)?.position, 1);
});

test("a move to where it already is, an unknown item and an unknown group do not move", () => {
  assert.equal(moveToGroup(BOARD, "b", "todo", 1), null);
  assert.equal(moveToGroup(BOARD, "zz", "todo"), null);
  assert.equal(moveToGroup(BOARD, "a", "nowhere"), null);
  assert.equal(moveToGroup(BOARD, "c", "todo"), null, "already last, and the default is last");
});

test("the input is never mutated", () => {
  const before = JSON.stringify(BOARD);
  moveToGroup(BOARD, "a", "doing", 0);
  moveOverItem(BOARD, "c", "a");
  assert.equal(JSON.stringify(BOARD), before);
});

test("dropped onto an item: before it in another group, into its place in its own", () => {
  assert.deepEqual(moveOverItem(BOARD, "a", "d")?.groups.doing, ["a", "d"]);
  // Leaving from above, the item lands after the one it was dropped on.
  assert.deepEqual(moveOverItem(BOARD, "a", "b")?.groups.todo, ["b", "a", "c"]);
  assert.deepEqual(moveOverItem(BOARD, "c", "a")?.groups.todo, ["c", "a", "b"]);
  assert.equal(moveOverItem(BOARD, "a", "a"), null);
});

test("earlier and later stay in the group, and stop at either end", () => {
  assert.deepEqual(moveWithinGroup(BOARD, "b", -1)?.groups.todo, ["b", "a", "c"]);
  assert.deepEqual(moveWithinGroup(BOARD, "b", 1)?.groups.todo, ["a", "c", "b"]);
  assert.equal(moveWithinGroup(BOARD, "a", -1), null);
  assert.equal(moveWithinGroup(BOARD, "c", 1), null);
  assert.equal(moveWithinGroup(BOARD, "d", 1), null);
});

test("groupOf finds the group, or says there is none", () => {
  assert.equal(groupOf(BOARD, "d"), "doing");
  assert.equal(groupOf(BOARD, "zz"), null);
});
