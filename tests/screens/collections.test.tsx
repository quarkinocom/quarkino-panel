/**
 * Collections: what is sent, what is refused, and what is not offered.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import type { RequestSpec } from "../../src/lib/api/transport.ts";
import { CollectionsScreen } from "../../src/screens/collections/CollectionsScreen.tsx";
import { refusal, renderScreen } from "../support/screen.tsx";

const as = { permissions: ["collections.*"] };
const list = <CollectionsScreen view="list" />;
const detail = (id: string) => <CollectionsScreen view="detail" params={{ id }} />;
const writes = (sent: readonly RequestSpec[]) => sent.filter(({ method }) => method !== "GET");

async function openRowMenu(name: string) {
  const row = await screen.findByRole("row", { name: new RegExp(name) });
  const menu = within(row)
    .getAllByRole("button")
    .find((one) => one.getAttribute("aria-haspopup"))!;
  fireEvent.keyDown(menu, { key: "Enter" });
}

test("the list draws the collections and leads to each one", async () => {
  renderScreen(list, as);
  const link = await screen.findByRole("link", { name: "Start here" });
  assert.equal(link.getAttribute("href"), "/content/collections/col_start");
  assert.ok(screen.getByRole("link", { name: "New collection" }));
});

test("the created filter asks for the days between", async () => {
  const { sent } = renderScreen(list, { ...as, search: "from=2026-11-01&to=2026-11-30" });
  await screen.findByRole("link", { name: "Start here" });
  const asked = sent.find(({ method, path }) => method === "GET" && path === "/admin/collections/");
  assert.equal(asked?.query?.createdFrom, "2026-11-01");
  assert.equal(asked?.query?.createdTo, "2026-11-30");
});

test("a refused list is refused, with nothing to create", async () => {
  renderScreen(list, { ...as, answer: () => refusal(403, "FORBIDDEN", "Not yours.") });
  assert.ok(await screen.findByText("Not yours."));
  assert.ok(screen.queryByRole("link", { name: "New collection" }) === null);
});

test("a key that is taken is said beside the key", async () => {
  const { sent, pushed } = renderScreen(<CollectionsScreen view="form" />, {
    ...as,
    answer: ({ method }) =>
      method === "POST"
        ? {
            ok: false,
            status: 409,
            body: {
              error: {
                code: "CONFLICT",
                message: "A collection has this key.",
                details: { fields: { key: "A collection has this key." } },
              },
            },
          }
        : null,
  });
  fireEvent.change(await screen.findByLabelText(/^Title/), { target: { value: "Start" } });
  fireEvent.change(screen.getByLabelText(/^Key/), { target: { value: "start-here" } });
  fireEvent.submit(document.querySelector("form")!);
  assert.ok(await screen.findByText("A collection has this key."));
  assert.deepEqual(pushed, []);
  assert.deepEqual(writes(sent)[0]!.body, { title: "Start", key: "start-here" });
});

test("the edit page sends the title and the purpose, never the key", async () => {
  const { sent, pushed } = renderScreen(
    <CollectionsScreen view="edit" editing params={{ id: "col_start" }} />,
    as,
  );
  const title = (await screen.findByLabelText(/^Title/)) as HTMLInputElement;
  assert.equal(title.value, "Start here");
  fireEvent.change(title, { target: { value: "Begin" } });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.deepEqual(pushed, ["/content/collections/col_start"]));
  const body = writes(sent)[0]!.body as Record<string, unknown>;
  assert.equal(body.title, "Begin");
  assert.ok(!("key" in body));
});

test("an action is drawn only for whoever may do it", async () => {
  renderScreen(detail("col_start"), { permissions: ["collections.view"] });
  assert.ok(await screen.findByRole("heading", { level: 1, name: "Start here" }));
  assert.ok(screen.queryByRole("button", { name: "Add member" }) === null);
  assert.ok(screen.queryByRole("button", { name: "Save order" }) === null);
});

test("the members are read as the contract has them, by type and id", async () => {
  renderScreen(detail("col_start"), { permissions: ["collections.*", "content.*.list"] });
  // An entry member is named by the entry it is, never by its id.
  assert.ok((await screen.findAllByText("Spring collection")).length > 0);
  // One the server cannot name is told by what it is, with why.
  assert.ok(screen.getByText("Term · term_bbb"));
  assert.ok(screen.getAllByText("No name: gone, or not yours to see").length > 0);
  assert.ok(screen.getByText("Not shown to everybody"));
  // The order's version is said as a time, not as the token it is.
  assert.ok(screen.queryByText("2026-12-19T08:41:02.000Z") === null);
});

test("an entry is found by a search and added by its id, which nobody types", async () => {
  const { sent } = renderScreen(detail("col_rail"), {
    permissions: ["collections.*", "entries.list", "users.list"],
  });
  await screen.findByRole("heading", { level: 1, name: "Homepage rail" });
  fireEvent.click(screen.getAllByRole("button", { name: "Add member" })[0]!);
  assert.ok(screen.queryByLabelText(/^Term/) === null);
  const box = await screen.findByRole("combobox", { name: /^Entry/ });
  fireEvent.focus(box);
  fireEvent.change(box, { target: { value: "Spring" } });
  fireEvent.pointerDown(await screen.findByRole("option", { name: /Spring collection/ }));
  fireEvent.click(screen.getByRole("button", { name: "Add at the end" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, { memberType: "entry", memberId: "ent_1" });
});

test("deleting asks for the key before it sends anything", async () => {
  const { sent } = renderScreen(list, as);
  await openRowMenu("Homepage rail");
  fireEvent.click(await screen.findByRole("menuitem", { name: "Delete" }));
  const confirm = await screen.findByRole("button", { name: "Delete forever" });
  assert.equal(writes(sent).length, 0);
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "homepage-rail" } });
  fireEvent.click(confirm);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(writes(sent)[0]!.method, "DELETE");
  assert.equal(writes(sent)[0]!.path, "/admin/collections/col_rail");
});

test("the page is drawn in Persian", async () => {
  renderScreen(list, { ...as, locale: "fa" });
  assert.ok(await screen.findByRole("heading", { level: 1, name: "مجموعه‌ها" }));
});

test("a term is found by its name, with the taxonomy it is of", async () => {
  const { sent } = renderScreen(detail("col_rail"), {
    permissions: ["collections.*", "entries.list", "taxonomy.list"],
  });
  await screen.findByRole("heading", { level: 1, name: "Homepage rail" });
  fireEvent.click(screen.getAllByRole("button", { name: "Add member" })[0]!);
  fireEvent.click(await screen.findByRole("radio", { name: /^Term/ }));
  const box = await screen.findByRole("combobox", { name: /^Term/ });
  fireEvent.focus(box);
  fireEvent.change(box, { target: { value: "Pans" } });
  fireEvent.pointerDown(await screen.findByRole("option", { name: "Pans · Store categories" }));
  fireEvent.click(screen.getByRole("button", { name: "Add at the end" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, { memberType: "term", memberId: "term_pans" });
});

test("an order somebody else has changed is said, and arranged again from the new one", async () => {
  let refused = false;
  renderScreen(detail("col_start"), {
    permissions: ["collections.*"],
    answer: ({ method }) => {
      if (method !== "PATCH" && method !== "PUT") return null;
      refused = true;
      return {
        ok: false,
        status: 409,
        body: {
          error: { code: "CONFLICT", key: "collection.version_conflict", message: "Late." },
        },
      };
    },
  });
  fireEvent.click(await screen.findByRole("button", { name: "Save order" }));
  const dialog = within(await screen.findByRole("dialog"));
  fireEvent.click((await dialog.findAllByRole("button", { name: /later/i }))[0]!);
  fireEvent.click(dialog.getByRole("button", { name: "Save order" }));
  assert.ok(await dialog.findByText("Someone changed the order meanwhile"));
  assert.ok(refused);
  fireEvent.click(dialog.getByRole("button", { name: "Reload" }));
  await waitFor(() =>
    assert.equal(dialog.queryByText("Someone changed the order meanwhile"), null),
  );
});
