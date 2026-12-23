import assert from "node:assert/strict";
import test from "node:test";

/**
 * While the server's menu is on its way, the sidebar draws skeleton rows and
 * nothing else: not the panel's own pages, which alone would be a menu of one
 * wrong entry.
 */
import * as React from "react";
import { screen } from "@testing-library/react";

import AppSidebar from "../../src/layout/AppSidebar.tsx";
import { ShellNavigation } from "../../src/layout/ShellNavigation.tsx";
import { renderScreen } from "../support/screen.tsx";

test("a menu still loading offers no entry of its own", async () => {
  const { sent } = renderScreen(
    <ShellNavigation>
      <AppSidebar />
    </ShellNavigation>,
    {
      // The menu never answers here; everything else is the fixtures'.
      answer: ({ path }) =>
        path.startsWith("/admin/navigation") ? (new Promise(() => {}) as never) : null,
    },
  );
  await new Promise((resolve) => setTimeout(resolve, 50));
  assert.ok(sent.some(({ path }) => path.startsWith("/admin/navigation")));
  assert.equal(screen.queryByRole("link", { name: /Catalogue/ }), null);
});
