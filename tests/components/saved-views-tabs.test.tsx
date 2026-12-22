/** `SavedViews` laid out as tabs: what it draws while waiting, after a failure, and once ready. */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen } from "@testing-library/react";

import { SavedViews, type SavedViewsProps } from "../../src/components/ui/saved-views.tsx";
import type { SavedView } from "../../src/lib/views/saved-view.ts";
import { localSavedViewStore } from "../../src/lib/views/local-store.ts";
import { renderPanel } from "../support/render.tsx";

const VIEWS: SavedView[] = [
  {
    id: "v1",
    resource: "records",
    name: "Open",
    state: { filters: { status: "open" } },
    scope: "ALL",
    isDefault: false,
    mine: true,
  },
  {
    id: "v2",
    resource: "records",
    name: "Mine",
    state: {},
    scope: "PRIVATE",
    isDefault: true,
    mine: true,
  },
];

const mount = (props: Partial<SavedViewsProps> = {}) =>
  renderPanel(
    <SavedViews
      layout="tabs"
      resource="records"
      views={VIEWS}
      activeId={null}
      query={{ page: 1, pageSize: 25 }}
      onApply={() => {}}
      store={localSavedViewStore}
      onChanged={() => {}}
      {...props}
    />,
  );

test("each view is a button that says whether it is chosen", () => {
  const applied: (string | null)[] = [];
  mount({ activeId: "v1", onApply: (view) => void applied.push(view?.id ?? null) });
  const group = screen.getByRole("group", { name: "Saved views" });
  assert.equal(group.querySelectorAll("button[aria-pressed]").length, 3);
  assert.equal(screen.getByRole("button", { name: "Open" }).getAttribute("aria-pressed"), "true");
  fireEvent.click(screen.getByRole("button", { name: "All records" }));
  fireEvent.click(screen.getByRole("button", { name: "Mine Only me Default" }));
  assert.deepEqual(applied, [null, "v2"]);
});

test("while the views are coming it says so, and offers nothing to press", () => {
  mount({ status: "loading" });
  assert.ok(screen.getByRole("status", { name: "Loading saved views" }));
  assert.ok(screen.queryByRole("button") === null);
});

test("after a failure it says the list still works, and asks again when told to", () => {
  let asked = 0;
  mount({ status: "error", onRetry: () => void (asked += 1) });
  assert.ok(
    screen.getByText("Saved views could not be loaded. The list below still works.", {
      exact: true,
    }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  assert.equal(asked, 1);
});

test("the menu layout is still the default", () => {
  mount({ layout: undefined });
  assert.ok(screen.queryByRole("group", { name: "Saved views" }) === null);
  assert.ok(screen.getByRole("button", { name: "All records" }));
});
