/**
 * Which submit failures a form shows against its fields, and which it
 * hands back to its caller.
 */
import assert from "node:assert/strict";
import test from "node:test";

import type { AppError } from "../../src/lib/api/app-error.ts";
import { serverFieldIssues } from "../../src/lib/forms/server-issues.ts";

const base: AppError = { code: "validation_failed", status: 422, message: "Invalid" };

test("a field error names its fields and the first one to take focus to", () => {
  assert.deepEqual(
    serverFieldIssues({ ...base, fields: { "contact.email": "Taken", title: "Too long" } }),
    { fields: { "contact.email": "Taken", title: "Too long" }, first: "contact.email" },
  );
});

test("an AppError whose fields name nothing is not a field error", () => {
  // The case `noUncheckedIndexedAccess` found: `Object.keys({})[0]` was read
  // as a field name, zero issues were shown, and the failure vanished.
  assert.equal(serverFieldIssues({ ...base, fields: {} }), null);
  assert.equal(serverFieldIssues(base), null);
  assert.equal(serverFieldIssues(new Error("network")), null);
});
