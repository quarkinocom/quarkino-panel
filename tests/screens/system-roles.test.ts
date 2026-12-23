/** Seeded roles in the operator's language, and a renamed one as it was renamed. */
import assert from "node:assert/strict";
import test from "node:test";

import type { Reading } from "../../src/lib/pages/binding.ts";
import { nameOf } from "../../src/screens/roles/capabilities.ts";
import { resourceName } from "../../src/screens/roles/resources.ts";
import { roleDescription, roleKeyName, roleName } from "../../src/screens/roles/system-roles.ts";

const words = (key: string) => `«${key}»`;

test("a seeded role still called what it was seeded as is said in the panel's words", () => {
  assert.equal(roleName({ key: "support", name: "Support" }, words), "«system-roles.support.name»");
  assert.equal(
    roleDescription(
      {
        key: "editor",
        name: "Editor",
        description: "Content, media, forms, menus, taxonomy and specs.",
      },
      words,
    ),
    "«system-roles.editor.description»",
  );
});

test("a renamed seeded role and a role of the operator's own keep their names", () => {
  assert.equal(roleName({ key: "support", name: "Help desk" }, words), "Help desk");
  assert.equal(roleName({ key: "qa_role", name: "Support" }, words), "Support");
  assert.equal(
    roleDescription({ key: "support", name: "Support", description: "Ours." }, words),
    "Ours.",
  );
  assert.equal(
    roleDescription({ key: "support", name: "Support", description: null }, words),
    null,
  );
});

test("a role known only by its key is named when it is seeded, and keyed when it is not", () => {
  assert.equal(roleKeyName("super_admin", words), "«system-roles.super_admin.name»");
  assert.equal(roleKeyName("qa_role", words), "qa_role");
});

test("a resource core sends with its key for a label is named; one with a real label keeps it", () => {
  assert.equal(resourceName("orders.reopen", "orders.reopen", words), "«resource.orders-reopen»");
  assert.equal(resourceName("orders.reopen", "بازگشایی", words), "بازگشایی");
  assert.equal(resourceName("content.faq", "content.faq", words), "content.faq");
});

test("the capabilities stage grants beyond the first set are named too", () => {
  const reading = { words } as unknown as Reading;
  for (const key of [
    "media:private_link",
    "second_factor_reset:manage",
    "storage:configure",
    "storage:migrate",
    "storage:status",
  ])
    assert.equal(nameOf(key, reading), `«cap.${key.replace(":", "-")}»`);
});
