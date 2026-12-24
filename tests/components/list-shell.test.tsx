import assert from "node:assert/strict";
import test from "node:test";

/**
 * What the shell owes a reader, where jsdom can see it: the roles, the words
 * and which node arrives in which state.
 *
 * The scope arithmetic is not here — it left the component into
 * `list-scope.ts` for exactly that reason — and neither is anything geometric.
 * What is left is the half about meaning: whether the strip is a tab list with
 * a name, whether a count is a count or an invention, and whether *no records*
 * and *no matches* reach a reader as two different sentences.
 */
import * as React from "react";
import { fireEvent, screen, within } from "@testing-library/react";

import { renderPanel, messages } from "../support/render.tsx";
import { ListShell } from "../../src/components/ui/list-shell.tsx";
import type { ListScope } from "../../src/components/ui/list-scope.ts";

const SCOPES: ListScope[] = [
  { id: "all", label: "All", count: 248 },
  { id: "archived", label: "Archived" },
  { id: "trash", label: "Trash", count: 0 },
];

function shell(props: Partial<React.ComponentProps<typeof ListShell>> = {}) {
  return (
    <ListShell
      status="ready"
      title="Records"
      empty={<p>No records yet</p>}
      noMatches={<p>Nothing matched</p>}
      {...props}
    >
      <p>the rows</p>
    </ListShell>
  );
}

/* ---- the count, which is the acceptance criterion ---------------------- */

test("a count renders when there is one and is absent when there is not", () => {
  renderPanel(shell({ scopes: SCOPES, scope: "all", onScopeChange: () => {} }));

  assert.match(screen.getByRole("tab", { name: /All/ }).textContent!, /248/);
  // Not "Archived 0", and not "Archived —": the backend cannot tally a scope,
  // so the tab says the label and stops.
  assert.equal(screen.getByRole("tab", { name: /Archived/ }).textContent, "Archived");
});

test("a genuine zero is drawn, because empty is not unknown", () => {
  renderPanel(shell({ scopes: SCOPES, scope: "all", onScopeChange: () => {} }));
  assert.match(screen.getByRole("tab", { name: /Trash/ }).textContent!, /0/);
});

test("a five-figure count is short to the eye and exact to a screen reader", () => {
  renderPanel(
    shell({
      scopes: [{ id: "all", label: "All", count: 124800 }],
      scope: "all",
      onScopeChange: () => {},
    }),
  );
  // Through `NumberValue`, so the tab's accessible name carries the full
  // figure while the tab itself stays a tab's width.
  assert.match(screen.getByRole("tab", { name: /All/ }).textContent!, /124,800/);
  assert.match(screen.getByRole("tab", { name: /All/ }).innerHTML, /124\.8K/);
});

test("a count is formatted for the reader's locale", () => {
  renderPanel(
    shell({ scopes: [{ id: "all", label: "All", count: 248 }], scope: "all", onScopeChange() {} }),
    { locale: "fa" },
  );
  assert.match(screen.getByRole("tab", { name: /All/ }).textContent!, /۲۴۸/);
});

/* ---- the scope a query created ---------------------------------------- */

test("a query-borne scope renders last, wherever it was declared", () => {
  renderPanel(
    shell({
      scopes: [
        { id: "all", label: "All" },
        { id: "search", label: "Search results", origin: "query" },
        { id: "trash", label: "Trash" },
      ],
      scope: "all",
      onScopeChange: () => {},
    }),
  );
  assert.deepEqual(
    screen.getAllByRole("tab").map((tab) => tab.textContent),
    ["All", "Trash", `Search results${messages.en.lists["scope-from-query"]}`],
  );
});

test("a query-borne scope says out loud why it is there", () => {
  renderPanel(
    shell({
      scopes: [
        { id: "all", label: "All" },
        { id: "search", label: "Search results", origin: "query" },
      ],
      scope: "all",
      onScopeChange: () => {},
    }),
  );
  // The old panel drew this tab identically to the permanent ones, which is
  // what made the strip unreadable. The glyph is the visible half and this is
  // the spoken one.
  const tab = screen.getByRole("tab", { name: /Search results/ });
  assert.match(tab.textContent!, new RegExp(messages.en.lists["scope-from-query"]));
  assert.equal(screen.getByRole("tab", { name: /^All$/ }).textContent, "All");
});

/* ---- the strip itself -------------------------------------------------- */

test("the strip is a tab list named by the page's own heading", () => {
  renderPanel(shell({ scopes: SCOPES, scope: "trash", onScopeChange: () => {} }));
  // Rather than a word this base invented for "scope", which no operator uses.
  assert.equal(screen.getByRole("tablist").getAttribute("aria-label"), null);
  assert.equal(
    document.getElementById(screen.getByRole("tablist").getAttribute("aria-labelledby")!)
      ?.textContent,
    "Records",
  );
});

test("the records are the one panel, named by the scope showing them", () => {
  renderPanel(shell({ scopes: SCOPES, scope: "trash", onScopeChange: () => {} }));
  const panel = screen.getByRole("tabpanel");
  assert.match(panel.textContent!, /the rows/);
  assert.equal(
    document.getElementById(panel.getAttribute("aria-labelledby")!)?.textContent,
    "Trash0",
  );
});

test("no scopes is no strip, and the records still render", () => {
  renderPanel(shell());
  assert.equal(screen.queryByRole("tablist"), null);
  assert.equal(screen.queryByRole("tabpanel"), null);
  assert.match(screen.getByText("the rows").textContent!, /the rows/);
});

test("a scope naming nothing is a throw, not a strip pointing at the wrong list", () => {
  assert.throws(
    () => renderPanel(shell({ scopes: SCOPES, scope: "gone", onScopeChange: () => {} })),
    /names no declared scope/,
  );
});

test("choosing a scope asks the caller, because the caller owns the query", () => {
  const asked: string[] = [];
  renderPanel(shell({ scopes: SCOPES, scope: "all", onScopeChange: (id) => asked.push(id) }));

  // `mouseDown`, which is what Radix listens for: a tab that only responded to
  // a synthesised `click` would be a tab this test believed in and nobody
  // could press.
  fireEvent.mouseDown(screen.getByRole("tab", { name: /Trash/ }), { button: 0 });
  assert.deepEqual(asked, ["trash"]);
  // Controlled: the strip still shows what it was told to show, because the
  // caller has not come back yet. A shell that moved on its own would be a
  // second owner of a value that decides what is fetched.
  assert.equal(screen.getByRole("tab", { name: /All/ }).getAttribute("aria-selected"), "true");
});

test("landing on a scope with the keyboard fires nothing until it is chosen", () => {
  const asked: string[] = [];
  renderPanel(shell({ scopes: SCOPES, scope: "all", onScopeChange: (id) => asked.push(id) }));

  // `activationMode="manual"`. Radix's default selects as focus lands, which
  // matters more here than on a detail page: a scope is a fetch every time, so
  // a keyboard user crossing five of them would fire five requests on the way
  // past.
  const trash = screen.getByRole("tab", { name: /Trash/ });
  trash.focus();
  fireEvent.focus(trash);
  assert.deepEqual(asked, [], "focus alone selected the scope");

  fireEvent.keyDown(trash, { key: "Enter" });
  assert.deepEqual(asked, ["trash"]);
});

/* ---- the five states --------------------------------------------------- */

test("no records and no matches are two different sentences", () => {
  renderPanel(shell({ status: "empty" }));
  assert.ok(screen.getByText("No records yet"));
  assert.equal(screen.queryByText("Nothing matched"), null);

  renderPanel(shell({ status: "no-matches" }));
  assert.ok(screen.getByText("Nothing matched"));
  assert.equal(screen.queryByText("No records yet"), null);
});

test("every state keeps the chrome, because the page is still that page", () => {
  for (const status of ["loading", "empty", "no-matches", "error"] as const) {
    renderPanel(
      shell({
        status,
        scopes: SCOPES,
        scope: "all",
        onScopeChange: () => {},
        primaryAction: <button type="button">New</button>,
        errorMessage: "refused",
      }),
    );
    assert.ok(screen.getByRole("heading", { name: "Records" }), status);
    // An operator whose list failed can still create a record, and can still
    // switch to a scope that works.
    assert.ok(screen.getByRole("button", { name: "New" }), status);
    assert.equal(screen.getAllByRole("tab").length, 3, status);
  }
});

test("loading is announced and not only drawn", () => {
  renderPanel(shell({ status: "loading" }));
  assert.equal(screen.getByText("Records").closest("div")?.querySelector("p"), null);
  assert.ok(document.querySelector("section[aria-busy='true']"));
  assert.equal(screen.queryByText("the rows"), null);
});

test("an error reaches the reader with its reference", () => {
  renderPanel(shell({ status: "error", errorMessage: "refused", requestId: "req_9" }));
  assert.match(document.body.textContent!, /refused/);
  assert.match(document.body.textContent!, /req_9/);
});

/* ---- the header -------------------------------------------------------- */

test("the icon names nothing, because the heading already did", () => {
  const { container } = renderPanel(
    shell({ icon: <svg data-testid="glyph" />, description: "What this list is for" }),
  );
  assert.equal(
    container.querySelector("[data-testid='glyph']")?.closest("span")?.getAttribute("aria-hidden"),
    "true",
  );
  assert.ok(screen.getByText("What this list is for"));
});

test("the primary action is outside the group the others share", () => {
  const { container } = renderPanel(
    shell({
      actions: <button type="button">Import</button>,
      primaryAction: <button type="button">New</button>,
    }),
  );
  const header = container.querySelector("header")!;
  const secondary = within(header).getByRole("button", { name: "Import" }).parentElement!;
  assert.equal(within(secondary).queryByRole("button", { name: "New" }), null);
});

test("an empty list does not float its create button over the empty state's own", () => {
  const { container: empty } = renderPanel(
    shell({ status: "empty", primaryAction: <button type="button">New</button> }),
  );
  assert.equal(empty.querySelector(".page-action"), null);
  const { container: rows } = renderPanel(
    shell({ status: "ready", primaryAction: <button type="button">New</button> }),
  );
  assert.ok(rows.querySelector(".page-action"));
});

test("a create something else already offers on a phone stays in the header", () => {
  const { container } = renderPanel(
    shell({
      status: "ready",
      floatPrimary: false,
      primaryAction: <button type="button">New</button>,
    }),
  );
  assert.equal(container.querySelector(".page-action"), null);
  assert.ok(within(container.querySelector("header")!).getByRole("button", { name: "New" }));
});
