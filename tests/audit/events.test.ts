import assert from "node:assert/strict";
import { test } from "node:test";

import {
  readActor,
  readAuditLog,
  readChangeRecord,
  readFieldChange,
  sortEvents,
} from "../../src/lib/audit/types.ts";

test("an audit-log row carries no values, so it carries no diff", () => {
  // The two Quarkino surfaces answer different questions. A component that
  // assumed one would render an empty diff under every audit row.
  const event = readAuditLog({
    id: "a1",
    action: "product.updated",
    targetType: "product",
    targetId: "p1",
    createdAt: "2026-08-31T09:00:00.000Z",
    actor: { id: "u1", displayName: "Ada", deleted: false },
  });

  assert.equal(event?.action, "product.updated");
  assert.deepEqual(event?.changes, []);
  assert.equal(event?.actor?.name, "Ada");
});

test("a change record keeps recorded and truncated per field", () => {
  const event = readChangeRecord({
    id: "c1",
    batchId: "b1",
    operation: "UPDATE",
    occurredAt: "2026-08-31T09:00:00.000Z",
    actorId: "u1",
    actorKind: "IMPERSONATED",
    impersonatorId: "u9",
    changes: [
      {
        field: "title",
        label: "Title",
        oldValue: "a",
        newValue: "b",
        valuesRecorded: true,
        truncated: false,
      },
      {
        field: "secret",
        label: "Secret",
        oldValue: null,
        newValue: null,
        valuesRecorded: false,
        truncated: false,
      },
      {
        field: "body",
        label: "Body",
        oldValue: "x",
        newValue: "y",
        valuesRecorded: true,
        truncated: true,
      },
    ],
  });

  assert.equal(event?.changes.length, 3);
  assert.equal(event?.changes[1].recorded, false);
  assert.equal(event?.changes[2].truncated, true);
});

test("an impersonated action names both people", () => {
  // Attributing to the impersonated account something they did not do is the
  // one thing an audit trail exists to prevent.
  const event = readChangeRecord({
    id: "c1",
    operation: "UPDATE",
    occurredAt: "2026-08-31T09:00:00.000Z",
    actorKind: "IMPERSONATED",
    actor: { id: "u1", displayName: "Customer", deleted: false },
    impersonator: { id: "u9", displayName: "Support", deleted: false },
    changes: [],
  });

  assert.equal(event?.actorKind, "impersonated");
  assert.equal(event?.actor?.name, "Customer");
  assert.equal(event?.impersonator?.name, "Support");
});

test("a deleted actor is a flag, never a name the server spelled", () => {
  // The spec's own note: clients localise their own wording from this. A
  // tombstone spelled server-side arrives in one language and sits in a panel
  // running in another.
  const actor = readActor({ id: "u1", displayName: "deleted-user", deleted: true });
  assert.equal(actor?.deleted, true);

  // An id with no record still names somebody; dropping it turns a traceable
  // action into an anonymous one.
  assert.equal(readActor(null, "u7")?.id, "u7");
  assert.equal(readActor(null, null), null);
});

test("values are rebuilt, and a row missing what identifies it is dropped", () => {
  assert.equal(readAuditLog({ action: "x", createdAt: "2026-01-01" }), null);
  assert.equal(readChangeRecord({ id: "c", operation: "UPDATE" }), null);
  assert.equal(readFieldChange({ label: "No field" }), null);
  // Recorded unless the server said otherwise: the other default claims we
  // lost values we in fact have.
  assert.equal(readFieldChange({ field: "f" })?.recorded, true);
});

test("newest first, because that is the order these are read in", () => {
  const at = (value: string) => ({ id: value, at: value, action: "x" });
  const sorted = sortEvents([at("2026-01-01"), at("2026-03-01"), at("2026-02-01")] as never);
  assert.deepEqual(
    sorted.map((event) => event.id),
    ["2026-03-01", "2026-02-01", "2026-01-01"],
  );
});
