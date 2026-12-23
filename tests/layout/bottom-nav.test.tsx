import assert from "node:assert/strict";
import test from "node:test";

/**
 * The bottom bar: what it draws from the panel's own tree, what it draws from
 * a server's, and the two sheets it opens.
 */
import * as React from "react";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PathnameContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";

import { renderPanel } from "../support/render.tsx";
import BottomNav from "../../src/layout/BottomNav.tsx";
import { NavigationProvider } from "../../src/lib/navigation/NavigationProvider.tsx";
import type { NavEntry, NavSection } from "../../src/lib/navigation/registry.ts";

const served: NavSection[] = [
  {
    key: "pinned",
    title: "Pinned",
    pinned: true,
    items: [{ key: "drafts", label: "Drafts", path: "/drafts", badge: 12 }],
  },
  {
    key: "main",
    title: "Main",
    items: [
      { key: "home", label: "Dashboard", path: "/" },
      { key: "archive", label: "Archive", path: "/archive" },
    ],
  },
];

const creatable: NavEntry[] = [{ key: "drafts", label: "Drafts", path: "/drafts" }];

function renderServed(quickCreate?: NavEntry[]) {
  return renderPanel(
    <NavigationProvider sections={served} quickCreate={quickCreate}>
      <BottomNav />
    </NavigationProvider>,
  );
}

const bar = () => screen.getByRole("navigation");

test("home comes first under its short word, then the tree's own first entry", () => {
  renderServed();
  const links = within(bar()).getAllByRole("link");
  assert.deepEqual(
    links.map((link) => link.getAttribute("href")),
    ["/", "/drafts"],
  );
  assert.equal(links[0].textContent?.trim(), "Home");
  assert.ok(
    within(bar())
      .getByRole("link", { name: /Drafts/ })
      .textContent?.includes("12 items"),
  );
});

test("the panel's own tree fills the bar with no backend, in the reader's language", () => {
  renderPanel(<BottomNav />, { locale: "fa" });
  const links = within(bar()).getAllByRole("link");
  assert.deepEqual(
    links.map((link) => link.getAttribute("href")),
    ["/", "/catalog"],
  );
  assert.ok(links.every((link) => /\p{Script=Arabic}/u.test(link.textContent ?? "")));
});

test("the bar is the menu's pages', and a page under one of them has none", () => {
  const at = (pathname: string) => {
    const { unmount } = renderPanel(
      <PathnameContext.Provider value={pathname}>
        <NavigationProvider sections={served}>
          <BottomNav />
        </NavigationProvider>
      </PathnameContext.Provider>,
    );
    const drawn = screen.queryByRole("navigation") !== null;
    unmount();
    return drawn;
  };
  assert.equal(at("/drafts"), true);
  assert.equal(at("/drafts/7"), false);
});

test("with nothing to create and no inbox, the menu is the only button", () => {
  renderServed();
  const buttons = within(bar()).getAllByRole("button");
  assert.deepEqual(
    buttons.map((button) => button.textContent?.trim()),
    ["Menu"],
  );
  assert.equal(buttons[0].getAttribute("aria-haspopup"), "dialog");
});

test("what the operator may create opens as a sheet", async () => {
  renderServed(creatable);
  await userEvent.click(within(bar()).getByRole("button", { name: "Create" }));
  const sheet = await screen.findByRole("dialog", { name: "Create" });
  assert.ok(within(sheet).getByRole("link", { name: "Drafts" }));
});

test("the menu finds a row by its name, and says when none matches", async () => {
  renderServed();
  await userEvent.click(within(bar()).getByRole("button", { name: "Menu" }));
  const sheet = await screen.findByRole("dialog", { name: "Menu" });
  const box = within(sheet).getByLabelText("Search the menu");

  await userEvent.type(box, "arch");
  assert.deepEqual(
    within(sheet)
      .getAllByRole("link")
      .map((link) => link.getAttribute("href")),
    ["/archive"],
  );

  await userEvent.type(box, "zzz");
  assert.equal(within(sheet).queryByRole("link"), null);
  assert.match(sheet.textContent ?? "", /Nothing in the menu matches “archzzz”/);
});

test("orders take the second slot for whoever may see them, ahead of what was pinned", () => {
  renderPanel(
    <NavigationProvider
      sections={[
        ...served,
        {
          key: "commerce",
          title: "Commerce",
          items: [{ key: "orders", label: "Orders", path: "/commerce/orders" }],
        },
      ]}
    >
      <BottomNav />
    </NavigationProvider>,
  );
  assert.deepEqual(
    within(bar())
      .getAllByRole("link")
      .map((link) => link.getAttribute("href")),
    ["/", "/commerce/orders"],
  );
});
