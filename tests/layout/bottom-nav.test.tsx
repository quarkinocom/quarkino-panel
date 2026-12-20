import assert from "node:assert/strict";
import test from "node:test";

/**
 * The bottom bar, rendered from the panel's own manifest.
 *
 * `tests/navigation/primary-nav.test.ts` holds the declaration to the manifest
 * as source text, because the unit half cannot load a file that imports
 * `.svg`. This half can, so it asks the question that one cannot: what does the
 * bar actually draw? Four destinations in the declared order, each under the
 * bar's own short word rather than the sidebar's row label, and More.
 */
import * as React from "react";
import { screen, within } from "@testing-library/react";

import { renderPanel } from "../support/render.tsx";
import BottomNav from "../../src/layout/BottomNav.tsx";
import { primaryNav, primaryNavPaths } from "../../src/config/navigation.tsx";

test("the bar draws the four declared destinations, in order, under their short words", () => {
  renderPanel(<BottomNav />);
  const bar = screen.getByRole("navigation");
  const links = within(bar).getAllByRole("link");
  assert.deepEqual(
    links.map((link) => link.getAttribute("href")),
    [...primaryNavPaths],
  );
  // "Profile", not the sidebar's "User Profile": a fifth of a 375px bar is not
  // a sidebar row, and that is why the bar has its own keys.
  assert.deepEqual(
    links.map((link) => link.textContent?.trim()),
    ["Home", "Calendar", "Profile", "Forms"],
  );
  assert.equal(primaryNav.length, 4, "four, and the fifth slot is More");
});

test("the fifth slot is More, and it says it opens a dialog", () => {
  renderPanel(<BottomNav />);
  const more = within(screen.getByRole("navigation")).getByRole("button", { name: "More" });
  assert.equal(more.getAttribute("aria-haspopup"), "dialog");
});

test("the short words follow the locale", () => {
  renderPanel(<BottomNav />, { locale: "fa" });
  const links = within(screen.getByRole("navigation")).getAllByRole("link");
  assert.equal(links.length, 4);
  assert.ok(links.every((link) => /\p{Script=Arabic}/u.test(link.textContent ?? "")));
});
