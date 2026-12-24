import assert from "node:assert/strict";
import test from "node:test";

import { canFillPath } from "../../src/lib/pages/schema.ts";

test("an address is filled only when every part it needs is there", () => {
  assert.equal(canFillPath("/commerce/inventory/products/[entryId]", { entryId: "ent_1" }), true);
  assert.equal(canFillPath("/commerce/inventory/products/[entryId]", { id: "u_1" }), false);
  assert.equal(canFillPath("/commerce/inventory/products/[entryId]", { entryId: "" }), false);
  assert.equal(canFillPath("/admin/{id}/x", { id: "a" }), true);
  assert.equal(canFillPath("/system/settings", {}), true);
});
