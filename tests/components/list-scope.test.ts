import assert from "node:assert/strict";
import { test } from "node:test";

import {
  isQueryBorne,
  orderScopes,
  resolveScope,
  type ListScope,
} from "../../src/components/ui/list-scope.ts";

const chosen = (id: string, count?: number): ListScope => ({ id, label: id, count });
const created = (id: string): ListScope => ({ id, label: id, origin: "query" });

test("a scope is the operator's unless it says otherwise", () => {
  assert.equal(isQueryBorne(chosen("all")), false);
  assert.equal(isQueryBorne({ id: "a", label: "a", origin: "operator" }), false);
  assert.equal(isQueryBorne(created("search")), true);
});

test("a query-borne scope moves to the end, wherever it was declared", () => {
  const ordered = orderScopes([chosen("all"), created("search"), chosen("trash")]);
  assert.deepEqual(
    ordered.map((scope) => scope.id),
    ["all", "trash", "search"],
  );
});

test("the operator's scopes keep their own order", () => {
  const ordered = orderScopes([chosen("trash"), chosen("all"), created("s"), chosen("review")]);
  assert.deepEqual(
    ordered.map((scope) => scope.id),
    ["trash", "all", "review", "s"],
  );
});

test("two query-borne scopes keep their own order too, after the rest", () => {
  const ordered = orderScopes([created("a"), chosen("all"), created("b")]);
  assert.deepEqual(
    ordered.map((scope) => scope.id),
    ["all", "a", "b"],
  );
});

test("nothing to reorder returns the same array, so a caller's memo survives", () => {
  const scopes = [chosen("all"), chosen("trash")];
  assert.equal(orderScopes(scopes), scopes);
});

test("no scopes is no active scope, and not a fallback", () => {
  assert.deepEqual(resolveScope([], "all"), { active: null, fellBack: false });
  assert.deepEqual(resolveScope([], undefined), { active: null, fellBack: false });
});

test("a named scope resolves to itself", () => {
  const scopes = [chosen("all"), chosen("trash")];
  const { active, fellBack } = resolveScope(scopes, "trash");
  assert.equal(active?.id, "trash");
  assert.equal(fellBack, false);
});

test("a scope naming nothing falls back to the first and says so", () => {
  const scopes = [chosen("all"), chosen("trash")];
  for (const requested of ["gone", "", undefined]) {
    const { active, fellBack } = resolveScope(scopes, requested);
    assert.equal(active?.id, "all", `requested ${String(requested)}`);
    assert.equal(fellBack, true, `requested ${String(requested)}`);
  }
});

test("a zero count is a count and an absent one is not", () => {
  // The whole of the acceptance criterion, at the level a type can hold it:
  // the backend cannot tally a scope, so `undefined` has to stay reachable
  // and must not collapse into the zero the panel would otherwise invent.
  assert.equal(chosen("trash", 0).count, 0);
  assert.equal(chosen("archived").count, undefined);
  assert.notEqual(chosen("trash", 0).count, chosen("archived").count);
});
