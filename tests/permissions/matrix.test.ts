import assert from "node:assert/strict";
import { test } from "node:test";

import {
  bulkState,
  columnPermissions,
  grants,
  readFlatCatalog,
  readGroupedCatalog,
  rowPermissions,
  withCapabilities,
  type Role,
} from "../../src/lib/permissions/types.ts";

const grouped = {
  groups: [
    {
      key: "content",
      label: "Content",
      resources: [
        {
          key: "entries",
          label: "Entries",
          developerOnly: false,
          actions: [
            { key: "read", label: "Read", permission: "content:read" },
            { key: "manage", label: "Manage", permission: "content:manage" },
          ],
        },
        {
          key: "webhooks",
          label: "Webhooks",
          developerOnly: true,
          actions: [{ key: "manage", label: "Manage", permission: "webhooks:manage" }],
        },
      ],
    },
  ],
};

const flat = {
  data: [
    { group: "Reports", key: "report.read", value: "report:read", description: "Read reports" },
    { group: "Reports", key: "report.write", value: "report:write", description: "Change reports" },
  ],
};

test("three levels become rows and an action axis", () => {
  const catalog = readGroupedCatalog(grouped);

  assert.deepEqual(
    catalog.rows.map((row) => row.label),
    ["Entries", "Webhooks"],
  );
  assert.deepEqual(
    catalog.columns.map((column) => column.key),
    ["read", "manage"],
  );
  assert.equal(catalog.rows[1].developerOnly, true);
});

test("a flat catalogue is one column wide, and that is the product's shape", () => {
  // A flat permission list has no action axis at all. A rectangular roles ×
  // actions grid is not a shape every backend has, and assuming it would make
  // this unbuildable on one that does not.
  const catalog = readFlatCatalog(flat);

  assert.equal(catalog.columns.length, 1);
  assert.deepEqual(
    catalog.rows.map((row) => row.actions[0].permission),
    ["report:read", "report:write"],
  );
});

test("a row missing what identifies it is dropped, not rendered blank", () => {
  assert.deepEqual(
    readGroupedCatalog({ groups: [{ label: "X", resources: [{ label: "no key" }] }] }).rows,
    [],
  );
  // A resource with no actions is not a row: an empty row in a permission
  // grid reads as "nothing is granted here" rather than "nothing exists here".
  assert.deepEqual(
    readGroupedCatalog({ groups: [{ label: "X", resources: [{ key: "a", actions: [] }] }] }).rows,
    [],
  );
  assert.deepEqual(readFlatCatalog({ data: [{ group: "g" }] }).rows, []);
  assert.deepEqual(readGroupedCatalog(null).rows, []);
});

test("a toggle returns the whole set, because the endpoint replaces", () => {
  // PUT /admin/roles/{id}/capabilities replaces rather than patches. Sending
  // one capability would clear the other twenty-two.
  const role: Role = { id: "r1", name: "Editor", capabilities: ["content:read", "media:manage"] };

  assert.deepEqual(withCapabilities(role, ["content:manage"], true), [
    "content:manage",
    "content:read",
    "media:manage",
  ]);
  assert.deepEqual(withCapabilities(role, ["media:manage"], false), ["content:read"]);
  // Removing something it never had is not an error and changes nothing.
  assert.deepEqual(withCapabilities(role, ["nope:manage"], false), [
    "content:read",
    "media:manage",
  ]);
});

test("bulk state distinguishes some from none, which a checkbox must", () => {
  const catalog = readGroupedCatalog(grouped);
  const role: Role = { id: "r1", name: "Editor", capabilities: ["content:read"] };

  assert.equal(bulkState(role, rowPermissions(catalog.rows[0])), "some");
  assert.equal(bulkState(role, ["content:read"]), "all");
  assert.equal(bulkState(role, ["webhooks:manage"]), "none");
  // An empty set is none, not all. `every` on an empty array says true, which
  // would render a bulk checkbox as fully granted over nothing.
  assert.equal(bulkState(role, []), "none");
});

test("a column reaches only the rows that have that action", () => {
  const catalog = readGroupedCatalog(grouped);

  assert.deepEqual(columnPermissions(catalog.rows, "read"), ["content:read"]);
  assert.deepEqual(columnPermissions(catalog.rows, "manage"), [
    "content:manage",
    "webhooks:manage",
  ]);
});

test("grants reads the role, never a role name", () => {
  // Client RBAC is UX. This asks what the server said the role holds, and
  // never infers permission from what a role is called.
  const role: Role = { id: "r1", name: "Administrator", capabilities: [] };
  assert.equal(grants(role, "content:manage"), false);
});
