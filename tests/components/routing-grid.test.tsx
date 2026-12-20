import assert from "node:assert/strict";
import test from "node:test";

/**
 * `RoutingGrid`: one cell one route, each saved on its own, and a
 * refusal that stays on the cell it belongs to while its neighbours save.
 */
import * as React from "react";
import { act } from "@testing-library/react";

import { renderPanel } from "../support/render.tsx";
import { RoutingGrid, type RouteChange } from "../../src/components/ui/routing-grid.tsx";
import type { AppError } from "../../src/lib/api/app-error.ts";

const ROWS = [
  { id: "created", label: "Created" },
  { id: "deleted", label: "Deleted" },
];
const COLUMNS = [
  { id: "mail", label: "Mailbox" },
  { id: "room", label: "Room" },
];

function server(refuse: Record<string, AppError> = {}) {
  const sent: RouteChange[] = [];
  const waiting: (() => void)[] = [];
  const setRoute = (change: RouteChange) =>
    new Promise<void>((resolve, reject) => {
      sent.push(change);
      waiting.push(() => {
        const key = `${change.row}/${change.column}`;
        const refusal = refuse[key];
        if (refusal) {
          delete refuse[key];
          reject(refusal);
        } else resolve();
      });
    });
  const answer = () => act(async () => void waiting.splice(0).forEach((go) => go()));
  return { sent, setRoute, answer };
}

function mount(props: Record<string, unknown> = {}, api = server()) {
  let reloads = 0;
  const view = renderPanel(
    <RoutingGrid
      label="Routes"
      rows={ROWS}
      columns={COLUMNS}
      routes={[{ row: "created", column: "mail" }]}
      setRoute={api.setRoute}
      onReload={() => (reloads += 1)}
      emptyAction={<button type="button">Add a destination</button>}
      {...props}
    />,
  );
  return { ...view, api, reloads: () => reloads };
}

const cell = (view: ReturnType<typeof mount>, row: string, column: string) =>
  view.getByRole("checkbox", { name: `Send ${row} to ${column}` });

test("each cell is named for its route and shows what the server holds", () => {
  const view = mount();
  assert.equal(cell(view, "Created", "Mailbox").getAttribute("aria-checked"), "true");
  assert.equal(cell(view, "Created", "Room").getAttribute("aria-checked"), "false");
  assert.equal(view.getAllByRole("checkbox").length, 4);
});

test("a cell saves on its own, ignores a second press while saving, and keeps what it saved", async () => {
  const view = mount();
  const target = cell(view, "Deleted", "Room");
  act(() => target.click());
  assert.deepEqual(view.api.sent, [{ row: "deleted", column: "room", on: true }]);
  assert.equal(target.getAttribute("aria-checked"), "true", "shown at once");
  assert.equal(target.closest("td")?.getAttribute("aria-busy"), "true");
  assert.equal((target as HTMLButtonElement).disabled, false, "focus is not dropped while saving");

  act(() => target.click());
  assert.equal(view.api.sent.length, 1, "a second press while saving sends nothing");

  await view.api.answer();
  assert.equal(target.getAttribute("aria-checked"), "true");
  assert.equal(target.closest("td")?.hasAttribute("aria-busy"), false);
});

test("partial: a refused cell goes back, carries its reason, and is retried; its neighbour stays saved", async () => {
  const api = server({
    "deleted/mail": { code: "CONFLICT", message: "That destination is paused.", status: 409 },
  });
  const view = mount({}, api);
  act(() => cell(view, "Deleted", "Mailbox").click());
  act(() => cell(view, "Created", "Room").click());
  await api.answer();

  const refused = cell(view, "Deleted", "Mailbox");
  assert.equal(refused.getAttribute("aria-checked"), "false", "back to what the server holds");
  assert.equal(refused.getAttribute("aria-invalid"), "true");
  const reason = document.getElementById(refused.getAttribute("aria-describedby")!);
  assert.match(
    reason?.textContent ?? "",
    /Deleted to Mailbox, turning on:.*That destination is paused\./,
  );
  assert.doesNotMatch(
    reason?.textContent ?? "",
    /Try again/,
    "the words, not the retry beside them",
  );
  assert.equal(cell(view, "Created", "Room").getAttribute("aria-checked"), "true");
  assert.equal(
    view.container.querySelector('[role="status"]')?.textContent,
    "1 route was not saved",
  );

  act(() => view.getByRole("button", { name: "Try again" }).click());
  assert.deepEqual(api.sent.at(-1), { row: "deleted", column: "mail", on: true });
  await api.answer();
  assert.equal(cell(view, "Deleted", "Mailbox").getAttribute("aria-checked"), "true");
  assert.equal(cell(view, "Deleted", "Mailbox").hasAttribute("aria-invalid"), false);
  assert.equal(view.container.querySelector('[role="status"]')?.textContent, "");
});

test("a fresh answer from the server replaces what was saved here", async () => {
  const api = server();
  const view = mount({}, api);
  act(() => cell(view, "Deleted", "Room").click());
  await api.answer();
  // The server's next answer does not hold the route: the grid follows it.
  view.rerender(
    <RoutingGrid
      label="Routes"
      rows={ROWS}
      columns={COLUMNS}
      routes={[{ row: "created", column: "mail" }]}
      setRoute={api.setRoute}
      onReload={() => {}}
      emptyAction={<button type="button">Add a destination</button>}
    />,
  );
  assert.equal(cell(view, "Deleted", "Room").getAttribute("aria-checked"), "false");
});

test("nowhere to route is an empty state with the caller's next step; no rows offers a reload", () => {
  const noColumns = mount({ columns: [] });
  assert.match(noColumns.container.textContent ?? "", /Nowhere to send anything yet/);
  assert.ok(noColumns.getByRole("button", { name: "Add a destination" }));

  const noRows = mount({ rows: [] });
  act(() => noRows.getByRole("button", { name: "Check again" }).click());
  assert.equal(noRows.reloads(), 1);
});

test("loading is a busy region, a failed load retries, and a 403 offers nothing to retry", () => {
  const loading = mount({ rows: undefined });
  assert.equal(loading.container.querySelector("section")?.getAttribute("aria-busy"), "true");

  const failed = mount({ error: { code: "INTERNAL", message: "", status: 500 } });
  act(() => failed.getByRole("button", { name: /try again/i }).click());
  assert.equal(failed.reloads(), 1);

  const forbidden = mount({ error: { code: "FORBIDDEN", message: "", status: 403 } });
  assert.equal(forbidden.container.querySelector("button"), null);
});

test("leaving cancels a save still in flight", () => {
  const signals: AbortSignal[] = [];
  const view = mount({
    setRoute: (_: RouteChange, signal: AbortSignal) => {
      signals.push(signal);
      return new Promise(() => {});
    },
  });
  act(() => cell(view, "Deleted", "Room").click());
  view.unmount();
  assert.equal(signals[0]?.aborted, true);
});
