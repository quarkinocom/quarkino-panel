/** Whether a policy's sizes were just changed here, so its older pictures want a rebuild. */
import assert from "node:assert/strict";
import test from "node:test";

import type { PolicyDetail } from "../../src/screens/upload-policies/policies.ts";
import {
  forgetSizes,
  justResized,
  rememberSizes,
} from "../../src/screens/upload-policies/resized.ts";

const policy = (id: string, renditionSet: PolicyDetail["renditionSet"]) =>
  ({ id, renditionSet }) as PolicyDetail;

test("a change of sizes is said once it is kept, until a rebuild is asked for", () => {
  const before = policy("a", { card: { width: 600 } });
  rememberSizes(before, { card: { width: 600, quality: 60 } });
  // Not kept yet, or refused.
  assert.equal(justResized(before), false);
  const after = policy("a", { card: { quality: 60, width: 600 } });
  assert.equal(justResized(after), true);
  forgetSizes("a");
  assert.equal(justResized(after), false);
});

test("a save that leaves the sizes alone says nothing", () => {
  const same = policy("b", { card: { width: 600, format: "webp" } });
  rememberSizes(same, { card: { format: "webp", width: 600 } });
  assert.equal(justResized(same), false);
});
