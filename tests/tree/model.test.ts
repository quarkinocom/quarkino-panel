import assert from "node:assert/strict";
import { test } from "node:test";

import {
  applyMove,
  canMoveInto,
  findNode,
  flattenTree,
  moveIntoPreviousSibling,
  moveOutToGrandparent,
  moveWithinSiblings,
  subtreeIds,
  type TreeNode,
} from "../../src/lib/tree/model.ts";

const tree = (): TreeNode[] => [
  {
    id: "a",
    label: "A",
    children: [
      { id: "a1", label: "A1" },
      { id: "a2", label: "A2", children: [{ id: "a2i", label: "A2i" }] },
    ],
  },
  { id: "b", label: "B" },
  { id: "c", label: "C", locked: true },
];

const ids = (nodes: readonly TreeNode[]): string[] =>
  nodes.flatMap((node) => [node.id, ...ids(node.children ?? [])]);

test("an open branch with nothing under it says why, on a row of its own", () => {
  const row = (node: Partial<TreeNode>) =>
    flattenTree([{ id: "a", label: "A", ...node }], new Set(["a"]));
  const why = (node: Partial<TreeNode>) => row(node).map(({ status }) => status);
  assert.deepEqual(why({ lazy: true }), ["loading", "loading"]);
  assert.deepEqual(why({ lazy: true, failed: "No." }), ["failed", "failed"]);
  assert.deepEqual(why({ lazy: true, children: [] }), ["empty", "empty"]);
  assert.deepEqual(why({ lazy: true, children: [{ id: "b", label: "B" }] }), [
    undefined,
    undefined,
  ]);
  // One that is not read late has nothing to say, and does not open.
  assert.deepEqual(why({ children: [] }), [undefined]);
  assert.equal(row({})[0]!.hasChildren, false);

  const [node, below] = row({ lazy: true });
  assert.equal(node!.about, undefined);
  assert.equal(below!.about, node!.node);
  assert.equal(below!.parentId, "a");
  assert.equal(below!.depth, 1);
});

test("a collapsed subtree is not rendered and not walked", () => {
  const collapsed = flattenTree(tree(), new Set());
  assert.deepEqual(
    collapsed.map((row) => row.node.id),
    ["a", "b", "c"],
  );

  const open = flattenTree(tree(), new Set(["a", "a2"]));
  assert.deepEqual(
    open.map((row) => `${row.node.id}@${row.depth}`),
    ["a@0", "a1@1", "a2@1", "a2i@2", "b@0", "c@0"],
  );
});

test("a node cannot move into its own descendant", () => {
  // The check a drag-and-drop library forgets. Allowing it detaches the
  // subtree from the tree: the nodes still exist, still have parents, and are
  // unreachable from the root.
  assert.equal(canMoveInto(tree(), "a", "a2i"), false);
  assert.equal(canMoveInto(tree(), "a", "a"), false);
  assert.equal(canMoveInto(tree(), "b", "a2"), true);
  assert.equal(canMoveInto(tree(), "b", null), true);
});

test("a locked node moves nowhere, and nothing moves into one", () => {
  assert.equal(canMoveInto(tree(), "c", "a"), false);
  assert.equal(canMoveInto(tree(), "b", "c"), false);
  assert.equal(moveWithinSiblings(tree(), "c", -1), null);
});

test("a move that cannot happen returns null rather than a no-op move", () => {
  // So the caller can stay silent instead of announcing a move that did not
  // occur — which is worse than not announcing, because it is wrong.
  assert.equal(moveWithinSiblings(tree(), "a", -1), null);
  assert.equal(moveWithinSiblings(tree(), "a1", -1), null);
  assert.equal(moveOutToGrandparent(tree(), "a"), null);
  assert.equal(moveIntoPreviousSibling(tree(), "a1"), null);
});

test("a move is the endpoint's own shape: a parent and its new order", () => {
  // PATCH /admin/taxonomies/{id}/terms/reorder takes exactly this, and so do
  // menus, blocks, content-type fields and spec-form groups.
  assert.deepEqual(moveWithinSiblings(tree(), "a1", 1), {
    parentId: "a",
    orderedIds: ["a2", "a1"],
  });
  assert.deepEqual(moveWithinSiblings(tree(), "b", -1), {
    parentId: null,
    orderedIds: ["b", "a", "c"],
  });
});

test("indent makes a node the last child of the sibling above it", () => {
  assert.deepEqual(moveIntoPreviousSibling(tree(), "a2"), {
    parentId: "a1",
    orderedIds: ["a2"],
  });
  assert.deepEqual(moveIntoPreviousSibling(tree(), "b"), {
    parentId: "a",
    orderedIds: ["a1", "a2", "b"],
  });
});

test("outdent puts a node directly after its old parent", () => {
  assert.deepEqual(moveOutToGrandparent(tree(), "a1"), {
    parentId: null,
    orderedIds: ["a", "a1", "b", "c"],
  });
  assert.deepEqual(moveOutToGrandparent(tree(), "a2i"), {
    parentId: "a",
    orderedIds: ["a1", "a2", "a2i"],
  });
});

test("applying a move keeps every node exactly once", () => {
  // The property that catches a detach-then-insert bug: nothing may be lost
  // and nothing duplicated, whichever direction the node went.
  const before = ids(tree()).sort();

  for (const [id, move] of [
    ["a1", moveIntoPreviousSibling(tree(), "b")],
    ["a2i", moveOutToGrandparent(tree(), "a2i")],
    ["b", moveWithinSiblings(tree(), "b", -1)],
  ] as const) {
    if (!move) throw new Error(`no move for ${id}`);
    const after = applyMove(tree(), id, move);
    assert.deepEqual(ids(after).sort(), before, `moving ${id} changed the node set`);
  }
});

test("a moved subtree travels with its children", () => {
  const move = moveIntoPreviousSibling(tree(), "a2");
  const next = applyMove(tree(), "a2", move!);
  const a1 = next[0].children![0];

  assert.equal(a1.id, "a1");
  assert.equal(a1.children?.[0].id, "a2");
  assert.equal(a1.children?.[0].children?.[0].id, "a2i");
});

test("subtreeIds is the node and everything under it", () => {
  assert.deepEqual(subtreeIds(tree()[0]), ["a", "a1", "a2", "a2i"]);
});

test("findNode reaches a node inside a collapsed ancestor", () => {
  // The announcement bug: a re-flattened tree with only the new parent
  // expanded does not contain a parent nested inside a collapsed one, and an
  // indent under a second-level node announced "position 1 of 1" with nobody
  // named.
  assert.equal(findNode(tree(), "a2i")?.label, "A2i");
  assert.equal(findNode(tree(), "nope"), null);
});
