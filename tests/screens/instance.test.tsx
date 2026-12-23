/** What the instance runs, a queue nobody works on, and one more try at a job. */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import { InstanceScreen } from "../../src/screens/instance/InstanceScreen.tsx";
import { isStuck } from "../../src/screens/instance/system.ts";
import { refusal, renderScreen } from "../support/screen.tsx";

const developer = { permissions: [], capabilities: ["instance:manage"] };
const openTab = async (name: string) => {
  const tab = await screen.findByRole("tab", { name });
  fireEvent.mouseDown(tab, { button: 0 });
  fireEvent.click(tab);
};

test("the build, the last upgrade and what is going away are said", async () => {
  renderScreen(<InstanceScreen view="overview" />, developer);
  assert.ok((await screen.findAllByText("2.0.0+trial.7")).length > 0);
  assert.ok(screen.getByText("Completed"));
  assert.ok(screen.getByText("These go away in a later version: commerce.priceRules"));
});

test("a queue with jobs and nobody working on them stands out", async () => {
  renderScreen(<InstanceScreen view="overview" />, developer);
  await openTab("Queues");
  const row = (await screen.findByText("media-renditions")).closest("tr")!;
  assert.ok(within(row).getByText("Worker down?"));
  assert.ok(within(screen.getByText("exports").closest("tr")!).getByText("1 failed"));
  assert.ok(within(screen.getByText("reminders").closest("tr")!).getByText("Paused"));
});

test("a job that has only just started to wait is not a stopped worker", () => {
  const counts = { waiting: 3, active: 0, delayed: 0, failed: 0 };
  const since = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
  assert.equal(isStuck({ counts, oldestWaitingAt: since(1) }), false);
  assert.equal(isStuck({ counts, oldestWaitingAt: since(30) }), true);
  assert.equal(isStuck({ counts: { ...counts, active: 1 }, oldestWaitingAt: since(30) }), false);
  assert.equal(isStuck({ counts, oldestWaitingAt: null }), false);
});

test("a slot says what was composed into it, and an event has nothing to say", async () => {
  renderScreen(<InstanceScreen view="overview" />, developer);
  await openTab("Extension points");
  await screen.findByText("kernel.navItems");
  assert.ok(screen.queryByRole("button", { name: "Actions for order.placed" }) === null);
  fireEvent.keyDown(screen.getByRole("button", { name: "Actions for kernel.navItems" }), {
    key: "Enter",
  });
  fireEvent.click(await screen.findByRole("menuitem", { name: "What was composed into it" }));
  const dialog = await screen.findByRole("dialog");
  assert.ok(within(dialog).getByText("commerce.orders"));
  assert.ok(within(dialog).getByText("NavItemPlacement"));
});

test("a failed job is read, tried again once, and leaves the list", async () => {
  const { sent } = renderScreen(
    <InstanceScreen view="failed" params={{ queue: "exports" }} />,
    developer,
  );
  assert.ok(await screen.findByRole("heading", { level: 1, name: "Failed jobs of exports" }));
  fireEvent.click(await screen.findByRole("button", { name: /export\.orders/ }));
  const drawer = await screen.findByRole("dialog");
  assert.ok(within(drawer).getByText("ENOSPC: no space left on device"));
  fireEvent.click(within(drawer).getByRole("button", { name: "Retry once" }));
  const asked = await screen.findByRole("alertdialog");
  assert.ok(within(asked).getByText("One more attempt at job 4182?"));
  fireEvent.click(within(asked).getByRole("button", { name: "Retry" }));
  assert.ok(await screen.findByText("No failed jobs"));
  await waitFor(() =>
    assert.deepEqual(
      sent.filter(({ method }) => method === "POST").map(({ path }) => path),
      ["/admin/system/queues/exports/failed/4182/retry"],
    ),
  );
});

test("a job somebody else tried again first is said, and the list is read again", async () => {
  const taken = refusal(409, "CONFLICT", "This job is not failed any more.");
  (taken.body as { error: { key?: string } }).error.key = "system.job_not_failed";
  const { sent } = renderScreen(<InstanceScreen view="failed" params={{ queue: "exports" }} />, {
    ...developer,
    answer: ({ method }) => (method === "POST" ? taken : null),
  });
  fireEvent.click(await screen.findByRole("button", { name: /export\.orders/ }));
  fireEvent.click(
    within(await screen.findByRole("dialog")).getByRole("button", { name: "Retry once" }),
  );
  const before = sent.length;
  const asked = await screen.findByRole("alertdialog");
  fireEvent.click(within(asked).getByRole("button", { name: "Retry" }));
  assert.ok(await screen.findByText("This job is not failed any more."));
  await waitFor(() => assert.ok(screen.queryByRole("alertdialog") === null));
  await waitFor(() =>
    assert.deepEqual(
      sent
        .slice(before)
        // The count line under the title is read again with the list, one row
        // at a time; it is not the list's own read.
        .filter(
          ({ query }) =>
            !Object.entries(query ?? {}).some(
              ([key, value]) => /size|limit/i.test(key) && String(value) === "1",
            ),
        )
        .map(({ method }) => method),
      ["POST", "GET"],
    ),
  );
});

for (const [what, broken] of [
  ["refused", refusal(500, "INTERNAL", "Not now.")],
  ["in a shape nobody expected", { ok: true, status: 200, body: { queues: [{}] } }],
] as const) {
  test(`queues that come back ${what} cost only their own block`, async () => {
    renderScreen(<InstanceScreen view="overview" />, {
      ...developer,
      answer: ({ path }) => (path.endsWith("/queues") ? broken : null),
    });
    await openTab("Queues");
    assert.ok(await screen.findByText(/^Not now\.$|^This part could not be shown$/));
    assert.ok(screen.getByRole("heading", { level: 1 }));
    await openTab("Extension points");
    assert.ok(await screen.findByText("kernel.navItems"));
  });
}

test("without the developer's capability the page asks for nothing", async () => {
  const { sent } = renderScreen(<InstanceScreen view="overview" />, { permissions: ["*"] });
  await waitFor(() => assert.ok(document.body.textContent));
  assert.deepEqual(
    sent.filter(({ path }) => path.includes("/queues")),
    [],
  );
});
