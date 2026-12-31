/**
 * The operator's helpdesk status in the shell: who is given one, what a change sends and
 * what it says while the desk does not count them present yet.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor } from "@testing-library/react";

import { NavigationProvider } from "../../src/lib/navigation/NavigationProvider.tsx";
import { useAgentPresence } from "../../src/screens/helpdesk/useAgentPresence.tsx";
import { renderScreen, steppingUp } from "../support/screen.tsx";

const Control = () => <>{useAgentPresence()?.control ?? <p>none</p>}</>;
const as = { permissions: ["helpdesk_conversations.*"] };

test("nobody without a desk in the menu is given a status, and nothing is asked", async () => {
  const { sent } = renderScreen(<Control />, as);
  assert.ok(await screen.findByText("none"));
  assert.deepEqual(sent, []);
});

test("the status is shown with the chats of the limit, and a change is sent", async () => {
  const { sent } = renderScreen(
    <NavigationProvider
      sections={[
        {
          key: "engagement",
          items: [{ key: "engagement.helpdesk", path: "/engagement/helpdesk" }],
        },
      ]}
    >
      <Control />
    </NavigationProvider>,
    as,
  );
  const trigger = await screen.findByRole("button", {
    name: "Helpdesk status: Online 2/3",
  });
  await waitFor(() => assert.ok(sent.some(({ path }) => path.endsWith("/heartbeat"))));
  fireEvent.keyDown(trigger, { key: "Enter" });
  fireEvent.click(await screen.findByRole("menuitemradio", { name: "Away" }));
  await waitFor(() =>
    assert.deepEqual(sent.find(({ method }) => method === "PUT")?.body, { status: "AWAY" }),
  );
  assert.ok(await screen.findByRole("button", { name: /Helpdesk status: Away/ }));
});

test("a change that asks for a fresh factor is sent again once given, and a heartbeat asks nothing", async () => {
  let asked = 0;
  const { ui, answer } = steppingUp(
    <NavigationProvider
      sections={[
        {
          key: "engagement",
          items: [{ key: "engagement.helpdesk", path: "/engagement/helpdesk" }],
        },
      ]}
    >
      <Control />
    </NavigationProvider>,
    () => (asked += 1),
  );
  const { sent } = renderScreen(ui, { ...as, answer });
  const trigger = await screen.findByRole("button", { name: /^Helpdesk status: Online/ });
  await waitFor(() => assert.ok(sent.some(({ path }) => path.endsWith("/heartbeat"))));
  assert.equal(asked, 0);
  fireEvent.keyDown(trigger, { key: "Enter" });
  fireEvent.click(await screen.findByRole("menuitemradio", { name: "Away" }));
  assert.ok(await screen.findByRole("button", { name: /Helpdesk status: Away/ }));
  assert.equal(asked, 1);
  assert.equal(sent.filter(({ method }) => method === "PUT").length, 2);
});
