/** Saved views above a list, as tabs: each state, and what each choice asks the server. */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import type { RawResponse, RequestSpec } from "../../src/lib/api/transport.ts";
import type { Operation } from "../../src/lib/api/operations.ts";
import type { RequestParts } from "../../src/lib/pages/binding.ts";
import { listUsers } from "../../src/lib/api/generated/quarkino-operations.ts";
import { countOf, queryOf, savedViewsFor, stateOf } from "../../src/screens/saved-views.ts";
import { UsersScreen } from "../../src/screens/users/UsersScreen.tsx";
import { refusal, renderScreen, type ScreenOptions } from "../support/screen.tsx";

const show = (options: ScreenOptions = {}) =>
  renderScreen(<UsersScreen view="list" />, { permissions: ["users.*", "roles.*"], ...options });

const isViews = (spec: RequestSpec) => spec.path.startsWith("/admin/saved-views");
/** Answers the saved views alone, and leaves everything else to the fixtures. */
const views = (answer: RawResponse) => (spec: RequestSpec) => (isViews(spec) ? answer : null);
/**
 * What the list itself last asked. The count line under the title asks the same
 * address for one row at a time, and is not the list's question.
 */
const probe = (query: RequestSpec["query"]) =>
  Object.entries(query ?? {}).some(
    ([key, value]) => /size|limit/i.test(key) && String(value) === "1",
  );
const asked = (sent: readonly RequestSpec[]) =>
  sent
    .filter(
      ({ method, path, query }) =>
        method === "GET" && /^\/admin\/users\/?$/.test(path) && !probe(query),
    )
    .at(-1)?.query;
const group = () => screen.findByRole("group", { name: "Saved views" });
/** The Admins tab, whose name ends in its count once that has come. */
const ADMINS = /^Admins(\s|$)/;
/** The "all" tab, whose name ends in the list's count once that has come. */
const ALL = /^All(\s|$)/;
const pressed = (name: string | RegExp) =>
  screen.getByRole("button", { name }).getAttribute("aria-pressed");

test("the views are tabs above the list, and every record is chosen until one is", async () => {
  show();
  const tabs = await group();
  assert.ok(await within(tabs).findByRole("button", { name: ADMINS }));
  assert.ok(within(tabs).getByRole("button", { name: /^My customers/ }));
  assert.equal(pressed(ALL), "true");
  assert.equal(pressed(ADMINS), "false");
  assert.ok(await screen.findByRole("link", { name: "Negar Rezaei" }));
});

test("a private view says so to a screen reader, not only with a padlock", async () => {
  show();
  await group();
  assert.ok(await screen.findByRole("button", { name: "My customers Only me" }));
});

test("choosing a view asks the list its question, and every record asks nothing", async () => {
  const { sent } = show();
  fireEvent.click(await screen.findByRole("button", { name: ADMINS }));
  await waitFor(() => assert.equal(asked(sent)?.role, "ADMIN"));
  assert.equal(pressed(ADMINS), "true");
  fireEvent.click(screen.getByRole("button", { name: ALL }));
  await waitFor(() => assert.equal(asked(sent)?.role, undefined));
  assert.equal(pressed(ALL), "true");
});

test("a view the address names is chosen, and a change to the list marks it modified", async () => {
  show({ search: "?f.role=ADMIN&view=svw_admins" });
  await group();
  await waitFor(() => assert.equal(pressed(ADMINS), "true"));
  assert.ok(screen.queryByText("Modified", { exact: true }) === null);
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: "neg" } });
  assert.ok(await screen.findByText("Modified", { exact: true }));
  // Somebody else's view: the change can be discarded or saved as a new one, not saved over it.
  const save = screen.getByRole("button", { name: "Save changes" }) as HTMLButtonElement;
  assert.ok(save.disabled);
  assert.ok(screen.getByRole("button", { name: "Discard" }));
});

test("the default view opens when the address asks nothing", async () => {
  const fallback = {
    views: [
      {
        id: "svw_mine",
        resource: "users",
        name: "Admins first",
        query: { filters: { role: "ADMIN" } },
        scope: "PRIVATE",
        isDefault: true,
        mine: true,
        createdAt: "2026-11-02T09:00:00.000Z",
        updatedAt: "2026-11-02T09:00:00.000Z",
      },
    ],
    total: 1,
    page: 1,
    pageSize: 100,
  };
  const { sent } = show({ answer: views({ ok: true, status: 200, body: fallback }) });
  await waitFor(() => assert.equal(asked(sent)?.role, "ADMIN"));
  assert.equal(pressed(/^Admins first/), "true");
  assert.ok(screen.queryByText("Modified", { exact: true }) === null);
});

test("a view saved without a page size or with an empty search is not modified when chosen", async () => {
  const { sent } = show();
  fireEvent.click(await screen.findByRole("button", { name: /^My customers/ }));
  await waitFor(() => assert.equal(asked(sent)?.role, "CUSTOMER"));
  assert.equal(pressed(/^My customers/), "true");
  assert.ok(screen.queryByText("Modified", { exact: true }) === null);
});

test("a change to a view the server refuses is said, not lost", async () => {
  show({
    answer: (spec) =>
      spec.method === "POST" && spec.path.endsWith("/default")
        ? refusal(500, "INTERNAL", "Could not make it the default.")
        : null,
  });
  fireEvent.click(await screen.findByRole("button", { name: /^My customers/ }));
  fireEvent.keyDown(await screen.findByRole("button", { name: "Manage My customers" }), {
    key: "Enter",
  });
  fireEvent.click(await screen.findByRole("menuitem", { name: "Make default" }));
  assert.ok(await screen.findByText("Could not make it the default.", { exact: true }));
});

test("with no views saved there is every record, and a way to save one", async () => {
  show({
    answer: views({ ok: true, status: 200, body: { views: [], total: 0, page: 1, pageSize: 100 } }),
  });
  const tabs = await group();
  // The one tab, and the chip that saves the list as a view.
  assert.equal(within(tabs).getAllByRole("button", { pressed: true }).length, 1);
  assert.equal(within(tabs).getAllByRole("button").length, 2);
  assert.ok(screen.getByRole("button", { name: "Save this view" }));
});

test("views that could not be read say so, offer a retry, and the list still works", async () => {
  show({ answer: views(refusal(500, "INTERNAL", "Broken.")) });
  assert.ok(
    await screen.findByText("Saved views could not be loaded. The list below still works.", {
      exact: true,
    }),
  );
  assert.ok(screen.getByRole("button", { name: "Try again" }));
  assert.ok(await screen.findByRole("link", { name: "Negar Rezaei" }));
});

test("views this operator may not see are left out, and the list is not", async () => {
  show({ answer: views(refusal(403, "FORBIDDEN", "Not yours.")) });
  assert.ok(await screen.findByRole("link", { name: "Negar Rezaei" }));
  assert.ok(screen.queryByRole("group", { name: "Saved views" }) === null);
  assert.ok(screen.queryByText("Not yours.") === null);
});

test("saving the list as a view sends its question and chooses the new view", async () => {
  const { sent } = show({ search: "?f.role=CUSTOMER" });
  await group();
  fireEvent.click(screen.getByRole("button", { name: "Save this view" }));
  fireEvent.change(await screen.findByRole("textbox", { name: "View name" }), {
    target: { value: "Shoppers" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Save view" }));
  await waitFor(() =>
    assert.ok(sent.some(({ method, path }) => method === "POST" && path === "/admin/saved-views/")),
  );
  const post = sent.find(({ method }) => method === "POST")!;
  assert.deepEqual(post.body, {
    resource: "users",
    name: "Shoppers",
    query: { pageSize: 25, filters: { role: "CUSTOMER" } },
    scope: "PRIVATE",
    isDefault: false,
  });
  await waitFor(() => assert.equal(pressed(/^Shoppers/), "true"));
});

test("a name already taken is said beside the name", async () => {
  show();
  await group();
  fireEvent.click(screen.getByRole("button", { name: "Save this view" }));
  fireEvent.change(await screen.findByRole("textbox", { name: "View name" }), {
    target: { value: "My customers" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Save view" }));
  assert.ok(await screen.findByText("You already have a view with that name.", { exact: true }));
});

test("a stored question is read field by field, and what is not the panel's is dropped", () => {
  assert.deepEqual(stateOf(null), {});
  assert.deepEqual(stateOf("role=ADMIN"), {});
  assert.deepEqual(
    stateOf({
      search: "neg",
      sort: [{ field: "email", dir: "asc" }],
      filters: { role: "ADMIN" },
      range: { from: "2026-01-01", to: 5 },
      pageSize: 50,
      columns: "x",
      other: true,
    }),
    {
      search: "neg",
      sort: [{ field: "email", dir: "asc" }],
      filters: { role: "ADMIN" },
      range: { from: "2026-01-01" },
      pageSize: 50,
    },
  );
  assert.deepEqual(stateOf({ sort: [{ field: "email", dir: "sideways" }], pageSize: 2.5 }), {});
  // Empty is absent, as the panel writes it.
  assert.deepEqual(stateOf({ search: " ", sort: [], filters: {}, range: { from: "" } }), {});
});

test("a view is written in the server's named shape, and read back as it was captured", () => {
  const state = {
    search: "neg",
    sort: [{ field: "email", dir: "desc" as const }],
    filters: { role: "ADMIN" },
    range: { from: "2026-01-01", to: "2026-02-01" },
    pageSize: 50,
  };
  const query = queryOf(state, listUsers.list);
  assert.deepEqual(query, {
    filters: { role: "ADMIN", q: "neg", createdFrom: "2026-01-01", createdTo: "2026-02-01" },
    sort: "-email",
    pageSize: 50,
  });
  assert.deepEqual(stateOf(query, listUsers.list), state);
  // A list that takes no search keeps it beside the named keys, where it is not counted.
  assert.deepEqual(queryOf({ search: "neg" }), { search: "neg" });
  assert.equal(countOf({ query: { search: "neg" }, count: 3 } as never), null);
  assert.equal(countOf({ query: query, count: 3 } as never), 3);
});

test("the store sends each change to its own operation, and reads back the panel's shape", async () => {
  const calls: string[] = [];
  const wire = {
    id: "svw_1",
    resource: "users",
    name: "Late",
    query: { search: "late", other: 1 },
    scope: "ROLE",
    isDefault: false,
    mine: true,
    createdAt: "2026-11-02T09:00:00.000Z",
    updatedAt: "2026-11-02T09:00:00.000Z",
  };
  const perform = async (operation: Operation, parts?: RequestParts) => {
    calls.push(`${operation.id} ${JSON.stringify(parts ?? {})}`);
    return operation.id === "listSavedViews"
      ? { views: [wire], total: 1, page: 1, pageSize: 100 }
      : wire;
  };
  const store = savedViewsFor("users").store(perform);
  assert.equal(store.shared, true);
  assert.deepEqual(
    (await store.list("users")).map((view) => view.state),
    [{ search: "late" }],
  );
  const updated = await store.update("svw_1", { name: "Later" });
  assert.equal(updated.scope, "ROLE");
  await store.setDefault("svw_1");
  await store.remove("svw_1");
  assert.deepEqual(calls, [
    'listSavedViews {"query":{"resource":"users","pageSize":"100"}}',
    'updateSavedView {"params":{"id":"svw_1"},"body":{"name":"Later"}}',
    'makeSavedViewDefault {"params":{"id":"svw_1"}}',
    'deleteSavedView {"params":{"id":"svw_1"}}',
  ]);
});

test("each view's count arrives after its tab, and a view not counted shows no number", async () => {
  const { sent } = show();
  const tabs = await group();
  await within(tabs).findByRole("button", { name: /^Admins\s*2$/ });
  const customers = within(tabs).getByRole("button", { name: /^My customers/ });
  assert.ok(!/\d/.test(customers.textContent!));
  const reads = sent.filter((spec) => spec.method === "GET" && isViews(spec));
  // The plain list first, so the tabs are drawn before any view is counted.
  assert.equal(reads[0]?.query?.withCounts, undefined);
  assert.ok(reads.some(({ query }) => query?.withCounts === "true"));
});

test("counts that fail leave the tabs as they were", async () => {
  show({
    answer: (spec) =>
      isViews(spec) && spec.query?.withCounts === "true" ? refusal(500, "INTERNAL") : null,
  });
  const tabs = await group();
  assert.ok(await within(tabs).findByRole("button", { name: "Admins" }));
  assert.ok(
    screen.queryByText("Saved views could not be loaded. The list below still works.") === null,
  );
});

test("a view that searches or keeps a date range is given no count", () => {
  const wire = (query: unknown) => ({ id: "v", query, count: 7 }) as Parameters<typeof countOf>[0];
  assert.equal(countOf(wire({ filters: { role: "ADMIN" } })), 7);
  assert.equal(countOf(wire({ filters: { role: "ADMIN" }, search: "neg" })), null);
  assert.equal(countOf(wire({ range: { from: "2026-01-01" } })), null);
  assert.equal(countOf({ ...wire({}), count: undefined }), null);
});

test("the all tab carries the whole list's count, and keeps it while a view narrows the list", async () => {
  show();
  const tabs = await group();
  await screen.findByRole("link", { name: "Negar Rezaei" });
  const all = await within(tabs).findByRole("button", { name: /^All \d+$/ });
  const whole = all.textContent;
  assert.equal(all.getAttribute("aria-pressed"), "true");
  fireEvent.click(within(tabs).getByRole("button", { name: ADMINS }));
  await waitFor(() => assert.equal(pressed(ADMINS), "true"));
  assert.equal(within(tabs).getByRole("button", { name: /^All/ }).textContent, whole);
});

test("a search narrows the list, and its count is not taken for the whole list's", async () => {
  show({ search: "?q=negar" });
  const tabs = await group();
  await screen.findByRole("link", { name: "Negar Rezaei" });
  assert.ok(within(tabs).getByRole("button", { name: /^All$/ }));
});
