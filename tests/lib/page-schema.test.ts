import assert from "node:assert/strict";
import test from "node:test";

import { fillPath } from "../../src/lib/pages/schema.ts";

test("both kinds of placeholder are filled, and what fills them is encoded", () => {
  assert.equal(fillPath("/a/[id]/edit", { id: "x y" }), "/a/x%20y/edit");
  assert.equal(fillPath("/a/{id}", { id: "../b" }), "/a/..%2Fb");
  assert.throws(() => fillPath("/a/{id}", {}), /id/);
});
