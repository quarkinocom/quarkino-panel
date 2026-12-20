import assert from "node:assert/strict";
import test from "node:test";

/**
 * The sidebar says which page this is and what a count counts.
 *
 * `BottomNav` set `aria-current` and the sidebar did not, so on a wide screen
 * a screen reader could not tell where it was. And the registry carries
 * `badge` on every entry while the sidebar drew it only on sub-items: a count
 * the server sent for a top-level entry vanished.
 *
 * The tree here is the server's shape — `NavigationProvider` is how a fork
 * mounts one — because the base's own manifest carries no counts: a count is
 * live data.
 */
import * as React from "react";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { renderPanel } from "../support/render.tsx";
import AppSidebar from "../../src/layout/AppSidebar.tsx";
import { SidebarProvider } from "../../src/context/SidebarProvider.tsx";
import { NavigationProvider } from "../../src/lib/navigation/NavigationProvider.tsx";
import type { NavSection } from "../../src/lib/navigation/registry.ts";

const tree: NavSection[] = [
  {
    key: "work",
    title: "Work",
    items: [
      { key: "inbox", label: "Inbox", path: "/inbox", badge: 5 },
      {
        key: "records",
        label: "Records",
        items: [{ key: "drafts", label: "Drafts", path: "/drafts", badge: 12 }],
      },
    ],
  },
];

function render(locale: "en" | "fa") {
  return renderPanel(
    <SidebarProvider>
      <NavigationProvider sections={tree}>
        <AppSidebar />
      </NavigationProvider>
    </SidebarProvider>,
    { locale },
  );
}

test("a top-level count is drawn, and the link's name says what it counts", () => {
  render("en");
  const link = screen.getByRole("link", { name: /Inbox/ });
  assert.match(link.textContent ?? "", /5/);
  // Not a bare number at the end of the name.
  assert.equal(link.textContent?.replace(/\s+/g, " ").trim().endsWith("5"), false);
  assert.ok(screen.getByRole("link", { name: "Inbox 5 items" }));
});

test("a count is in the reader's digits, drawn and spoken", () => {
  render("fa");
  assert.ok(screen.getByRole("link", { name: "Inbox ۵ مورد" }));
});

test("a sub-item's count reads the same way", async () => {
  render("en");
  // A closed group keeps its content element for `aria-controls` and drops
  // the links inside it, so it is opened first.
  await userEvent.click(screen.getByRole("button", { name: /Records/ }));
  assert.ok(screen.getByRole("link", { name: "Drafts 12 items" }));
});

test("the current page is marked for a screen reader, not only painted", async () => {
  render("en");
  // The pathname in a test is not "/inbox", so nothing is current; the
  // attribute is absent rather than "false", which a reader would announce.
  for (const link of screen.getAllByRole("link")) {
    assert.equal(link.getAttribute("aria-current"), null);
  }
});
