/**
 * A page under a list, on a phone: one header. The shell's top bar carries the
 * page's title, the trail under it steps aside, `⋯` sits on the title's line,
 * and the save bar marks a changed form.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor } from "@testing-library/react";

import { MOBILE_QUERY } from "../../src/hooks/useMediaQuery.ts";
import { useShellTitle } from "../../src/hooks/useShellTitle.ts";
import { BroadcastsScreen } from "../../src/screens/broadcasts/BroadcastsScreen.tsx";
import { CampaignsScreen } from "../../src/screens/campaigns/CampaignsScreen.tsx";
import { RolesScreen } from "../../src/screens/roles/RolesScreen.tsx";
import { setMediaQuery } from "../support/dom.ts";
import { renderScreen } from "../support/screen.tsx";

setMediaQuery(MOBILE_QUERY, true);

/** What the shell's top bar would draw. */
function Bar() {
  return <output data-testid="bar">{useShellTitle() ?? ""}</output>;
}

const as = { permissions: ["broadcasts.*", "notifications.list"] };

test("a record page lends its name to the top bar, and keeps ⋯ on the title's line", async () => {
  renderScreen(
    <>
      <Bar />
      <BroadcastsScreen view="detail" params={{ id: "bc_hours" }} />
    </>,
    as,
  );
  const heading = await screen.findByRole("heading", { level: 1, name: "New opening hours" });
  await waitFor(() => assert.equal(screen.getByTestId("bar").textContent, "New opening hours"));
  const menu = await screen.findByRole("button", { name: /^Actions for/ });
  const line = heading.closest("header > div > div");
  assert.ok(line?.contains(menu), "⋯ is not on the title's line");
  const trail = screen.queryByRole("navigation", { name: /breadcrumb/i });
  if (trail) assert.ok(trail.closest(".max-lg\\:hidden"), "the trail is a second header");
});

test("a form's heading steps back for the top bar, and its subtitle takes the whole width", async () => {
  renderScreen(
    <>
      <Bar />
      <CampaignsScreen view="form" />
    </>,
    { permissions: ["coupons.*", "currencies.list"] },
  );
  const heading = await screen.findByRole("heading", { level: 1 });
  await waitFor(() => assert.equal(screen.getByTestId("bar").textContent, heading.textContent));
  assert.match(heading.className, /\[data-shell-title\]_&\]:sr-only/);
  const subtitle = heading.closest("header")?.querySelector("p");
  if (subtitle) assert.doesNotMatch(subtitle.className, /(^|\s)max-w-prose/);
});

test("a changed form says so in the save bar, beside a marker", async () => {
  renderScreen(<CampaignsScreen view="form" />, { permissions: ["coupons.*", "currencies.list"] });
  const status = () =>
    [...document.querySelectorAll('[role="status"]')].find((node) =>
      node.textContent?.includes("Unsaved changes"),
    );
  assert.equal(status(), undefined);
  fireEvent.change(await screen.findByLabelText(/^Name/), { target: { value: "Summer" } });
  await waitFor(() => assert.ok(status(), "no unsaved marker"));
  assert.ok(status()!.querySelector('[aria-hidden="true"]'), "no dot beside the words");
});

test("a role's ⋯ stays on its title's line, not under the subtitle", async () => {
  renderScreen(<RolesScreen view="detail" params={{ id: "role_support" }} />, {
    permissions: ["roles.*"],
  });
  // The menu comes with the record; the heading is read once it has.
  const menu = await screen.findByRole("button", { name: /^Actions for/ });
  const heading = screen.getByRole("heading", { level: 1 });
  assert.ok(heading.closest("header > div > div")?.contains(menu));
});
