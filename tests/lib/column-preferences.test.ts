/**
 * A stored preference has to survive the next release.
 *
 * That is the whole risk with persisted column state: it was written against
 * the columns as they were, and it is read against the columns as they are. A
 * naive implementation makes a newly added column invisible — it is not in the
 * stored order, so it sorts nowhere — and throws on a column since removed.
 * Both failures look like the table is broken and neither is reproducible
 * without the operator's own storage.
 */
import test from "node:test";
import assert from "node:assert/strict";

import { applyColumnPreferences, moveColumn } from "../../src/hooks/useTablePreferences.tsx";

const columns = [{ id: "name" }, { id: "status" }, { id: "amount" }, { id: "created" }];
const ids = (list: { id: string }[]) => list.map((column) => column.id);

test("no preference leaves the declared order alone", () => {
  assert.deepEqual(ids(applyColumnPreferences(columns, {})), [
    "name",
    "status",
    "amount",
    "created",
  ]);
});

test("hidden columns are removed, and order is applied", () => {
  assert.deepEqual(
    ids(applyColumnPreferences(columns, { hidden: ["status"], order: ["amount", "name"] })),
    ["amount", "name", "created"],
  );
});

test("a column the preference never heard of still appears", () => {
  // Written when the table had three columns; read when it has four. The new
  // one must show up, not vanish into a gap in the stored order.
  assert.deepEqual(ids(applyColumnPreferences(columns, { order: ["amount", "name", "status"] })), [
    "amount",
    "name",
    "status",
    "created",
  ]);
});

test("a column the preference names but the table no longer has is skipped", () => {
  assert.deepEqual(
    ids(applyColumnPreferences(columns, { order: ["removed", "amount", "gone", "name"] })),
    ["amount", "name", "status", "created"],
  );
});

test("hiding wins over ordering, so a hidden column cannot be reintroduced by an order", () => {
  assert.deepEqual(
    ids(applyColumnPreferences(columns, { hidden: ["amount"], order: ["amount", "name"] })),
    ["name", "status", "created"],
  );
});

test("moving a column stops at the ends rather than wrapping", () => {
  const order = ["name", "status", "amount"];
  assert.deepEqual(moveColumn(order, "status", -1), ["status", "name", "amount"]);
  assert.deepEqual(moveColumn(order, "status", 1), ["name", "amount", "status"]);
  // A column at the start that wrapped to the end would move the opposite way
  // from the arrow the operator pressed.
  assert.deepEqual(moveColumn(order, "name", -1), order);
  assert.deepEqual(moveColumn(order, "amount", 1), order);
  assert.deepEqual(moveColumn(order, "absent", 1), order);
});

/* ---- defaultHidden — the earlier answer to the identifier token ---------------
 *
 * The decision is that a support code is a column that arrives switched off,
 * rather than a token in every row of every screen. What makes that work is a
 * distinction the shape of `ColumnPreferences` does not make on its own:
 * "absent from `hidden`" has to mean *undecided* in one case and *decided to
 * show* in the other, and these four tests are the whole of it.
 */

const withDefault = [...columns, { id: "reference", defaultHidden: true }];

test("a defaultHidden column is absent when the operator has expressed no preference", () => {
  assert.deepEqual(ids(applyColumnPreferences(withDefault, {})), [
    "name",
    "status",
    "amount",
    "created",
  ]);
});

test("an empty hidden list is a decision, and it overrides the default", () => {
  // The distinction the whole feature rests on. `hidden: []` is the operator
  // saying *show everything*, which `ColumnVisibility` writes the moment they
  // touch it — and a default that survived that would be a column nothing
  // could turn on.
  assert.deepEqual(ids(applyColumnPreferences(withDefault, { hidden: [] })), [
    "name",
    "status",
    "amount",
    "created",
    "reference",
  ]);
});

test("a stored preference decides on its own, in both directions", () => {
  assert.deepEqual(ids(applyColumnPreferences(withDefault, { hidden: ["amount"] })), [
    "name",
    "status",
    "created",
    "reference",
  ]);
  assert.deepEqual(ids(applyColumnPreferences(withDefault, { hidden: ["reference"] })), [
    "name",
    "status",
    "amount",
    "created",
  ]);
});

test("a default-hidden column still takes its place in a stored order once shown", () => {
  assert.deepEqual(
    ids(applyColumnPreferences(withDefault, { hidden: [], order: ["reference", "name"] })),
    ["reference", "name", "status", "amount", "created"],
  );
});
