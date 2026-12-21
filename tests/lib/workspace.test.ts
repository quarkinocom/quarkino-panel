/**
 * Which workspace the operator is inside, as a decision rather than a
 * render: none, one, several, and a link naming one they are not in.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { actingWorkspace, currentOf, resolveWorkspace } from "../../src/lib/workspace/resolve.ts";

const NORTH = { id: "north", name: "North" };
const SOUTH = { id: "south", name: "South" };
const BOTH = [NORTH, SOUTH];

test("no workspaces is a supported answer: in none, whatever the address says", () => {
  assert.deepEqual(resolveWorkspace([], null, null), { kind: "none" });
  assert.deepEqual(resolveWorkspace([], "north", "south"), { kind: "none" });
});

test("one workspace is one, not a switcher", () => {
  assert.deepEqual(resolveWorkspace([NORTH], null, null), { kind: "one", current: NORTH });
});

test("the address wins, then this browser's last choice, then the first", () => {
  assert.equal(currentOf(resolveWorkspace(BOTH, "south", "north"))?.id, "south");
  assert.equal(currentOf(resolveWorkspace(BOTH, null, "south"))?.id, "south");
  assert.equal(currentOf(resolveWorkspace(BOTH, null, null))?.id, "north");
  assert.equal(resolveWorkspace(BOTH, null, null).kind, "many");
});

test("a remembered workspace the operator has left is passed over, quietly", () => {
  // A habit of this browser's, not a claim about where they meant to be.
  assert.equal(currentOf(resolveWorkspace(BOTH, null, "gone"))?.id, "north");
});

test("an address naming a workspace they are not in is said, not swapped", () => {
  const state = resolveWorkspace(BOTH, "gone", "south");
  assert.deepEqual(state, { kind: "not-a-member", requested: "gone" });
  assert.equal(currentOf(state), null);
  // Even with one workspace to fall back on: the link meant somewhere else.
  assert.equal(resolveWorkspace([NORTH], "gone", null).kind, "not-a-member");
});

test("an empty parameter is no parameter", () => {
  assert.equal(currentOf(resolveWorkspace(BOTH, "", "south"))?.id, "south");
});

test("a list nobody could read is not an operator with no workspaces", () => {
  assert.deepEqual(resolveWorkspace(null, "south", "north"), { kind: "unknown", wanted: "south" });
  assert.deepEqual(resolveWorkspace(null, "", "north"), { kind: "unknown", wanted: "north" });
  assert.deepEqual(resolveWorkspace(null, null, null), { kind: "unknown", wanted: null });
});

test("requests name the workspace the address names, proven or not", () => {
  assert.equal(actingWorkspace(resolveWorkspace(BOTH, "south", null)), "south");
  // Both would otherwise act in the backend's default workspace.
  assert.equal(actingWorkspace(resolveWorkspace(BOTH, "gone", null)), "gone");
  assert.equal(actingWorkspace(resolveWorkspace(null, "south", null)), "south");
  assert.equal(actingWorkspace(resolveWorkspace([], "south", null)), null);
});
