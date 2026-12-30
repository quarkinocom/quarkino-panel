/**
 * Menus: what the screen sends, what it refuses and what it does not offer.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import type { RequestSpec } from "../../src/lib/api/transport.ts";
import { MenusScreen } from "../../src/screens/menus/MenusScreen.tsx";
import { refusal, renderScreen } from "../support/screen.tsx";

const as = { permissions: ["menus.*"] };
const writes = (sent: readonly RequestSpec[]) => sent.filter(({ method }) => method !== "GET");
const call = ({ method, path }: RequestSpec) => `${method} ${path}`;

test("the list draws each menu and leads to its page", async () => {
  renderScreen(<MenusScreen view="list" />, as);
  const link = await screen.findByRole("link", { name: "Main menu" });
  assert.equal(link.getAttribute("href"), "/content/menus/menu_main");
  assert.equal(
    screen.getByRole("link", { name: "New menu" }).getAttribute("href"),
    "/content/menus/new",
  );
});

test("a refused list is refused and offers nothing to create", async () => {
  renderScreen(<MenusScreen view="list" />, {
    ...as,
    answer: () => refusal(403, "FORBIDDEN", "Not yours."),
  });
  assert.ok(await screen.findByText("Not yours."));
  assert.ok(screen.queryByRole("link", { name: "New menu" }) === null);
});

test("the edit page sends the settings and never the slug", async () => {
  const { sent } = renderScreen(
    <MenusScreen view="edit" editing params={{ id: "menu_main" }} />,
    as,
  );
  const name = (await screen.findByLabelText(/^Name/)) as HTMLInputElement;
  assert.equal(name.value, "Main menu");
  fireEvent.change(name, { target: { value: "Primary" } });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  const [saved] = writes(sent);
  assert.equal(call(saved!), "PATCH /admin/menus/menu_main");
  const body = saved!.body as Record<string, unknown>;
  assert.equal(body.name, "Primary");
  assert.equal("slug" in body, false);
});

test("the tree is drawn, and who may not edit is offered no settings", async () => {
  renderScreen(<MenusScreen view="detail" params={{ id: "menu_main" }} />, {
    permissions: ["menus.view", "menus.list"],
  });
  assert.ok(await screen.findByRole("tree"));
  assert.ok(screen.queryByRole("link", { name: "Menu settings" }) === null);
  assert.ok(screen.queryByRole("button", { name: "New item" }) === null);
});

test("the screen is Persian for a Persian reader", async () => {
  renderScreen(<MenusScreen view="list" />, { ...as, locale: "fa" });
  assert.ok(await screen.findByRole("heading", { level: 1, name: "منوها" }));
});

test("a menu is made with its slug and its settings", async () => {
  const { sent, pushed } = renderScreen(<MenusScreen view="form" />, as);
  fireEvent.change(await screen.findByLabelText(/^Name/), { target: { value: "Side" } });
  fireEvent.change(screen.getByLabelText(/^Slug/), { target: { value: "side" } });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  const [made] = writes(sent);
  assert.equal(call(made!), "POST /admin/menus/");
  assert.deepEqual(made!.body, {
    name: "Side",
    slug: "side",
    location: null,
    locale: null,
    layout: "STANDARD",
    isActive: true,
  });
  await waitFor(() => assert.deepEqual(pushed, ["/content/menus/menu_new_1"]));
});

test("the created filter asks the server for the days between", async () => {
  const { sent } = renderScreen(<MenusScreen view="list" />, {
    ...as,
    search: "from=2026-11-01&to=2026-11-30",
  });
  await screen.findByRole("link", { name: "Main menu" });
  // The tabs count theirs apart; the list asks for these days.
  const asked = sent.find(
    ({ path, query }) => /^\/admin\/menus\/?$/.test(path) && query?.createdFrom !== undefined,
  );
  assert.equal(asked?.query?.createdFrom, "2026-11-01");
  assert.equal(asked?.query?.createdTo, "2026-11-30");
});

test("an item the site no longer links is marked, and its label is saved by itself", async () => {
  const { sent } = renderScreen(<MenusScreen view="detail" params={{ id: "menu_main" }} />, as);
  fireEvent.click(await screen.findByText(/^Old page \(no link\)/));
  fireEvent.click(await screen.findByRole("button", { name: "Edit “Old page”" }));
  const dialog = await screen.findByRole("dialog");
  assert.ok(within(dialog).getByText(/The stored address is no longer accepted/));
  fireEvent.change(within(dialog).getByLabelText(/^Label/), { target: { value: "Archive" } });
  fireEvent.submit(dialog.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  // The address is judged whenever it is sent.
  assert.deepEqual(writes(sent)[0]!.body, { label: "Archive" });
});

test("the places of the other menus are offered for a new one", async () => {
  renderScreen(<MenusScreen view="form" />, as);
  const place = (await screen.findByLabelText(/^Location/)) as HTMLInputElement;
  await waitFor(() =>
    assert.deepEqual(
      [...document.getElementById(place.getAttribute("list")!)!.children].map(
        (one) => (one as HTMLOptionElement).value,
      ),
      ["footer", "header"],
    ),
  );
});
