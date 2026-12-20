import assert from "node:assert/strict";
import test from "node:test";

/**
 * Where a table's columns are kept, and the seam that lets a fork decide.
 *
 * An earlier issue is the issue this comes from, and its finding was about a *sentence*:
 * `CLAUDE.md` said three seams exist because no backend had the endpoint,
 * and for this one that is not true — Quarkino has
 * `GET`/`PATCH /me/preferences` and a `PUT /admin/navigation/preferences`
 * whose body is `pinned`/`hidden`/`order`, which is this shape one axis over.
 * So the fork that has somewhere to put these needs somewhere to say so, and
 * that is `ColumnPreferencesProvider`.
 *
 * What is asserted here is the part a fork can silently lose: that the hook
 * reads the *injected* store rather than the local one, and that nothing
 * reaches `localStorage` once a store is provided. A provider that is quietly
 * ignored looks exactly like a working one until the second machine.
 */
import * as React from "react";
import { act } from "@testing-library/react";

import { renderPanel } from "../support/render.tsx";
import {
  ColumnPreferencesProvider,
  localColumnPreferenceStore,
  useColumnPreferenceStore,
  useTablePreferences,
  type ColumnPreferenceStore,
  type ColumnPreferences,
} from "../../src/hooks/useTablePreferences.tsx";

/**
 * A stand-in for the fork's own store.
 *
 * It caches per id for the reason the doc comment gives: `useSyncExternalStore`
 * compares snapshots by identity, so a store returning a fresh object each call
 * is an infinite render rather than a slow one.
 */
function fakeStore(): ColumnPreferenceStore & { saved: [string, ColumnPreferences][] } {
  const values = new Map<string, ColumnPreferences>();
  const listeners = new Set<() => void>();
  const saved: [string, ColumnPreferences][] = [];
  const empty: ColumnPreferences = {};
  return {
    saved,
    shared: true,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    snapshot: (id) => values.get(id) ?? empty,
    save(id, next) {
      saved.push([id, next]);
      values.set(id, next);
      for (const listener of listeners) listener();
    },
  };
}

function Columns({ id }: { id: string }) {
  const [preferences, update] = useTablePreferences(id);
  const store = useColumnPreferenceStore();
  return (
    <button
      type="button"
      data-testid="columns"
      data-shared={String(store.shared)}
      onClick={() => update({ hidden: ["status"] })}
    >
      {(preferences.hidden ?? []).join(",") || "nothing hidden"}
    </button>
  );
}

test("with no provider, a table arranges itself in this browser", () => {
  window.localStorage.clear();
  const view = renderPanel(<Columns id="orders" />);

  assert.equal(view.getByTestId("columns").dataset.shared, "false");
  act(() => view.getByTestId("columns").click());

  assert.equal(view.getByTestId("columns").textContent, "status");
  // The default store is the only one the base can implement, and per browser
  // is what it is — the storage read here is the assertion, not an aside.
  assert.deepEqual(JSON.parse(window.localStorage.getItem("table-preferences:orders") ?? "null"), {
    hidden: ["status"],
  });
  view.unmount();
});

test("a provided store is the one the table reads and writes", () => {
  window.localStorage.clear();
  const store = fakeStore();
  const view = renderPanel(
    <ColumnPreferencesProvider store={store}>
      <Columns id="orders" />
    </ColumnPreferencesProvider>,
  );

  act(() => view.getByTestId("columns").click());

  assert.deepEqual(store.saved, [["orders", { hidden: ["status"] }]]);
  assert.equal(view.getByTestId("columns").textContent, "status");
  // Nothing fell through to the browser. A store that is read but not written
  // to, or written to *as well*, is two arrangements disagreeing on the next
  // machine.
  assert.equal(window.localStorage.getItem("table-preferences:orders"), null);
  view.unmount();
});

test("a screen can tell an operator where these live", () => {
  const store = fakeStore();
  const view = renderPanel(
    <ColumnPreferencesProvider store={store}>
      <Columns id="orders" />
    </ColumnPreferencesProvider>,
  );

  // `shared` exists so a screen never claims an arrangement follows somebody
  // when it does not — `local-store.ts` records the same rule for saved views.
  assert.equal(view.getByTestId("columns").dataset.shared, "true");
  assert.equal(localColumnPreferenceStore.shared, false);
  view.unmount();
});
