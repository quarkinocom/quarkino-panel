/** Seeded roles in the operator's language, and a renamed one as it was renamed. */
import assert from "node:assert/strict";
import test from "node:test";

import { resourceName } from "../../src/screens/roles/resources.ts";
import { roleKeyName, roleName, storedRoleName } from "../../src/screens/roles/system-roles.ts";

const words = (key: string) => `«${key}»`;

test("a role goes by the server's label, and by its name where it has none", () => {
  assert.equal(roleName({ label: "پشتیبانی", name: "Support" }), "پشتیبانی");
  assert.equal(roleName({ name: "Help desk" }), "Help desk");
});

test("a stored name is said in the panel's words while nobody has renamed the role", () => {
  assert.equal(
    storedRoleName({ key: "support", name: "Support" }, words),
    "«system-roles.support»",
  );
  assert.equal(storedRoleName({ key: "support", name: "Help desk" }, words), "Help desk");
  assert.equal(storedRoleName({ key: "qa_role", name: "Support" }, words), "Support");
});

test("a role known only by its key is named when it is seeded, and keyed when it is not", () => {
  assert.equal(roleKeyName("super_admin", words), "«system-roles.super_admin»");
  assert.equal(roleKeyName("qa_role", words), "qa_role");
});

test("a resource core sends with its key for a label is named; one with a real label keeps it", () => {
  assert.equal(resourceName("orders.reopen", "orders.reopen", words), "«resource.orders-reopen»");
  assert.equal(resourceName("orders.reopen", "بازگشایی", words), "بازگشایی");
  assert.equal(resourceName("content.faq", "content.faq", words), "content.faq");
});
