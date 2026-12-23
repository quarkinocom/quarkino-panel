import assert from "node:assert/strict";
import test from "node:test";

/**
 * The sidebar says which page this is and what a count counts.
 *
 * The tree here is the server's shape, because the panel's own manifest
 * carries no counts: a count is live data.
 */
import * as React from "react";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PathnameContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";

import { renderPanel } from "../support/render.tsx";
import AppSidebar from "../../src/layout/AppSidebar.tsx";
import {
  NavigationProvider,
  type NavigationStatus,
  type NavPin,
} from "../../src/lib/navigation/NavigationProvider.tsx";
import type { NavSection } from "../../src/lib/navigation/registry.ts";

const tree: NavSection[] = [
  {
    key: "pinned",
    title: "Pinned",
    pinned: true,
    items: [{ key: "inbox", label: "Inbox", path: "/inbox", badge: 5 }],
  },
  {
    key: "work",
    title: "Work",
    items: [
      { key: "drafts", label: "Drafts", path: "/drafts", badge: 12 },
      { key: "queue", label: "Queue", path: "/queue", badge: 3 },
      { key: "archive", label: "Archive", path: "/archive", badge: 0 },
    ],
  },
];

function render(
  locale: "en" | "fa" = "en",
  state: {
    sections?: NavSection[];
    status?: NavigationStatus;
    retry?: () => void;
    pin?: NavPin;
  } = {},
) {
  const { sections = tree, ...rest } = state;
  return renderPanel(
    <NavigationProvider sections={sections} {...rest}>
      <AppSidebar />
    </NavigationProvider>,
    { locale },
  );
}

test("a pinned entry's count is drawn, and the link's name says what it counts", () => {
  render();
  const link = screen.getByRole("link", { name: "Inbox 5 items" });
  assert.match(link.textContent ?? "", /5/);
});

test("a count is in the reader's digits, drawn and spoken", () => {
  render("fa");
  assert.ok(screen.getByRole("link", { name: "Inbox ۵ مورد" }));
});

test("a folded section says how much waits inside it, and an open one lets its rows say it", async () => {
  render();
  const section = screen.getByRole("button", { name: "Work 15 items" });
  assert.equal(section.getAttribute("aria-expanded"), "false");
  assert.equal(screen.queryByRole("link", { name: /Drafts/ }), null);

  await userEvent.click(section);
  assert.ok(screen.getByRole("link", { name: "Drafts 12 items" }));
  assert.equal(section.getAttribute("aria-expanded"), "true");
  assert.equal(section.textContent?.trim(), "Work");
  // The server sends a zero; a row of zeros hides the twelve.
  assert.equal(screen.getByRole("link", { name: /Archive/ }).textContent?.trim(), "Archive");
});

test("on a page the tree does not cover, no row claims to be the current one", () => {
  render();
  for (const link of screen.getAllByRole("link")) {
    assert.equal(link.getAttribute("aria-current"), null);
  }
});

test("the page's own row is marked, its section is open, and a page under it still lights it", () => {
  const at = (pathname: string) => {
    const { unmount } = renderPanel(
      <PathnameContext.Provider value={pathname}>
        <NavigationProvider sections={tree}>
          <AppSidebar />
        </NavigationProvider>
      </PathnameContext.Provider>,
    );
    const marked = screen
      .getAllByRole("link")
      .filter((link) => link.hasAttribute("aria-current"))
      .map((link) => [link.getAttribute("href"), link.getAttribute("aria-current")]);
    unmount();
    return marked;
  };
  assert.deepEqual(at("/drafts"), [["/drafts", "page"]]);
  assert.deepEqual(at("/drafts/7"), [["/drafts", "true"]]);
});

test("the rail names what it draws as a glyph, and a section opens beside it", async () => {
  render();
  await userEvent.click(screen.getByRole("button", { name: "Collapse menu" }));
  assert.ok(screen.getByRole("button", { name: "Expand menu" }));
  assert.ok(screen.getByRole("link", { name: "Inbox 5 items" }));

  await userEvent.click(screen.getByRole("button", { name: "Work 15 items" }));
  const menu = await screen.findByRole("menu");
  assert.deepEqual(
    within(menu)
      .getAllByRole("menuitem")
      .map((item) => item.getAttribute("href")),
    ["/drafts", "/queue", "/archive"],
  );
});

test("a menu on its way says so", () => {
  render("en", { sections: [], status: "loading" });
  assert.match(screen.getByRole("status").textContent ?? "", /Loading the menu/);
});

test("a menu that failed offers to ask again", async () => {
  let asked = 0;
  render("en", { sections: [], status: "error", retry: () => (asked += 1) });
  assert.match(screen.getByRole("status").textContent ?? "", /could not be loaded/);
  await userEvent.click(screen.getByRole("button", { name: "Try again" }));
  assert.equal(asked, 1);
});

test("an empty menu is an answer, not a failure", () => {
  render("en", { sections: [], status: "empty" });
  assert.match(screen.getByRole("status").textContent ?? "", /Nothing in this workspace/);
  assert.equal(screen.queryByRole("button", { name: "Try again" }), null);
});

test("a row pins and unpins, and says which it will do", async () => {
  const asked: string[] = [];
  const pin: NavPin = {
    busy: false,
    isPinned: (key) => key === "inbox",
    toggle: (key) => void asked.push(key),
  };
  render("en", { pin });
  await userEvent.click(screen.getByRole("button", { name: "Unpin Inbox" }));
  await userEvent.click(screen.getByRole("button", { name: /^Work/ }));
  const drafts = screen.getByRole("button", { name: "Pin Drafts to the top" });
  assert.equal(drafts.getAttribute("aria-pressed"), "false");
  await userEvent.click(drafts);
  assert.deepEqual(asked, ["inbox", "drafts"]);
});

test("where the source cannot keep pins, no row offers them", () => {
  render();
  assert.equal(screen.queryByRole("button", { name: /^Pin |^Unpin / }), null);
});
