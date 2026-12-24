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
  fireEvent.click(screen.getByRole("button", { name: "All" }));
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

test("the all tab shows the whole list's count when it is given, and none when it is not", () => {
  const { unmount } = mount({ total: 342 });
  assert.ok(screen.getByRole("button", { name: "All 342" }));
  unmount();
  mount();
  assert.ok(screen.getByRole("button", { name: "All" }));
});

test("saving the list as a view is a chip at the end of the strip", () => {
  mount();
  const group = screen.getByRole("group", { name: "Saved views" });
  const last = [...group.querySelectorAll("button")].at(-1)!;
  assert.equal(last.textContent, "Save this view");
  assert.equal(last.getAttribute("aria-pressed"), null);
});

test("a private view's hidden words are held inside the scrolling strip", () => {
  // `sr-only` is absolute. Placed against an ancestor outside the scroller, the
  // padlock's "Only me" hung past the edge and the page scrolled sideways at 320px.
  mount();
  const group = screen.getByRole("group", { name: "Saved views" });
  assert.ok(group.classList.contains("overflow-x-auto"));
  assert.ok(group.classList.contains("relative"), "the strip does not hold its hidden words");
  const hidden = screen.getByText("Only me");
  assert.ok(hidden.classList.contains("sr-only"));
  assert.ok(hidden.closest("button")!.classList.contains("relative"));
});

test("saving the list is a small dashed chip, not a button's height", () => {
  mount();
  const chip = screen.getByRole("button", { name: "Save this view" });
  for (const name of ["border-dashed", "text-theme-xs", "py-1"]) {
    assert.ok(chip.classList.contains(name), `the chip has no ${name}`);
  }
  assert.ok(!chip.classList.contains("py-3"));
});

test("with nowhere to keep views, the tabs are only chosen: none is saved, changed or managed", () => {
  const applied: (string | null)[] = [];
  mount({
    store: undefined,
    activeId: "v1",
    // Narrowed past the view, so it reads as changed.
    query: { page: 1, pageSize: 25, filters: { status: "closed" } },
    onApply: (view) => void applied.push(view?.id ?? null),
  });
  assert.equal(screen.queryByRole("button", { name: "Save this view" }), null);
  assert.equal(screen.queryByRole("button", { name: "Save changes" }), null);
  assert.equal(screen.queryByRole("button", { name: /^Manage/ }), null);
  // Going back to the view is still offered: it only asks the list again.
  fireEvent.click(screen.getByRole("button", { name: "Discard" }));
  assert.deepEqual(applied, ["v1"]);
});
