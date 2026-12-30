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
  // A tab may carry a count once it has been read.
  const tab = await screen.findByRole("tab", { name: new RegExp(`^${name}`) });
  fireEvent.mouseDown(tab, { button: 0 });
  fireEvent.click(tab);
};

test("the build, the last upgrade and what is going away are said", async () => {
  renderScreen(<InstanceScreen view="overview" />, developer);
  assert.ok((await screen.findAllByText("2.0.0+trial.7")).length > 0);
  assert.ok(screen.getByText("Completed"));
  assert.ok(screen.getByText("These go away in a later version: commerce.priceRules"));
});

test("the four figures share a row, and the unknown migrations say what above zero means", async () => {
  renderScreen(<InstanceScreen view="overview" />, developer);
  const label = await screen.findByText("Unknown migrations");
  const row = label.closest(".grid")!;
  assert.match(row.className, /@3xl:grid-cols-4/);
  const card = [...row.children].find((one) => one.contains(label)) as HTMLElement;
  assert.ok(within(card).getByText("Above 0: the database is newer than the code"));
});

test("a module the panel knows is named, with its key beside the name", async () => {
  renderScreen(<InstanceScreen view="overview" />, developer);
  const row = (await screen.findByText("Commerce")).closest("tr")!;
  assert.ok(within(row).getByText("commerce"));
  assert.ok(within(row).getByText("checkout"));
});

test("the build and the last upgrade sit side by side", async () => {
  renderScreen(<InstanceScreen view="overview" />, developer);
  const build = await screen.findByRole("heading", { name: "Build" });
  const upgrade = screen.getByRole("heading", { name: "Last upgrade" });
  const pair = build.closest(".grid")!;
  assert.match(pair.className, /lg:grid-cols-2/);
  assert.ok(pair.contains(upgrade));
});

test("the queues tab counts the queues", async () => {
  renderScreen(<InstanceScreen view="overview" />, developer);
  assert.ok(await screen.findByRole("tab", { name: /^Queues\s*4$/ }));
});

test("retention and live connections are links to their own pages, for who may read them", async () => {
  renderScreen(<InstanceScreen view="overview" />, {
    permissions: ["realtime.view"],
    capabilities: ["instance:manage", "settings:manage"],
  });
  const retention = await screen.findByRole("link", { name: "Data retention" });
  assert.equal(retention.getAttribute("href"), "/system/retention");
  const live = screen.getByRole("link", { name: "Live connections" });
  assert.equal(live.getAttribute("href"), "/system/realtime");
  assert.equal(screen.queryByRole("tab", { name: "Data retention" }), null);
});

test("a page the person may not read is not offered as a tab", async () => {
  renderScreen(<InstanceScreen view="overview" />, developer);
  await screen.findByRole("tab", { name: /^Build and modules/ });
  assert.equal(screen.queryByRole("link", { name: "Data retention" }), null);
  assert.equal(screen.queryByRole("link", { name: "Live connections" }), null);
});

test("a queue with jobs and nobody working on them stands out", async () => {
  renderScreen(<InstanceScreen view="overview" />, developer);
  await openTab("Queues");
  const row = (await screen.findByText("media-renditions")).closest("tr")!;
  assert.ok(within(row).getByText("Worker may be down"));
  assert.ok(within(screen.getByText("exports").closest("tr")!).getByText("1 failed"));
  assert.ok(within(screen.getByText("reminders").closest("tr")!).getByText("Paused"));
});

test("a stopped worker is told by how long the first job has waited, and by nothing else", () => {
  const since = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
  assert.equal(isStuck({ paused: false, oldestWaitingAt: since(1) }), false);
  assert.equal(isStuck({ paused: false, oldestWaitingAt: since(30) }), true);
  // Paused on purpose, and it says so itself.
  assert.equal(isStuck({ paused: true, oldestWaitingAt: since(30) }), false);
  assert.equal(isStuck({ paused: false, oldestWaitingAt: null }), false);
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
  ["in a shape nobody expected", { ok: true, status: 200, body: { queues: [null] } }],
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

test("a queue that says nothing of itself is a row of dashes that leads nowhere", async () => {
  renderScreen(<InstanceScreen view="overview" />, {
    ...developer,
    answer: ({ path }) =>
      path.endsWith("/queues") ? { ok: true, status: 200, body: { queues: [{}] } } : null,
  });
  await openTab("Queues");
  const panel = within(await screen.findByRole("tabpanel"));
  await waitFor(() => assert.ok(panel.getAllByText("—").length > 0));
  assert.deepEqual(panel.queryAllByRole("link"), []);
  assert.ok(screen.getByRole("heading", { level: 1 }));
});

test("without the developer's capability the page asks for nothing", async () => {
  const { sent } = renderScreen(<InstanceScreen view="overview" />, { permissions: ["*"] });
  await waitFor(() => assert.ok(document.body.textContent));
  assert.deepEqual(
    sent.filter(({ path }) => path.includes("/queues")),
    [],
  );
});

test("a queue read without its counts keeps its row, with a dash for each count", async () => {
  const errors: unknown[] = [];
  const log = console.error;
  console.error = (...args: unknown[]) => void errors.push(args);
  try {
    const uncounted = {
      name: "qa-uncounted",
      owner: "kernel",
      paused: false,
      oldestWaitingAt: null,
    };
    renderScreen(<InstanceScreen view="overview" />, {
      ...developer,
      answer: ({ path }) =>
        path.endsWith("/queues") ? { ok: true, status: 200, body: { queues: [uncounted] } } : null,
    });
    await openTab("Queues");
    const row = (await screen.findByText("qa-uncounted")).closest("tr")!;
    // The four counts and the state are not known, and nothing has waited yet.
    assert.equal(within(row).getAllByText("—").length, 6);
    assert.equal(screen.queryByText("This part could not be shown"), null);
    assert.ok(!errors.some((one) => /reading 'waiting'/.test(String(one))));
  } finally {
    console.error = log;
  }
});

test("queues that do not answer are said to be unreadable, never empty", async () => {
  const said = "The queues do not answer right now.";
  const answer = ({ path }: { path: string }) =>
    path.startsWith("/admin/system/queues") ? refusal(503, "SERVICE_UNAVAILABLE", said) : null;
  const list = renderScreen(<InstanceScreen view="failed" params={{ queue: "exports" }} />, {
    ...developer,
    answer,
  });
  await screen.findByText(said);
  assert.equal(screen.queryByText("No failed jobs"), null);
  list.unmount();
  renderScreen(<InstanceScreen view="overview" />, { ...developer, answer });
  await openTab("Queues");
  await screen.findByText(said);
  assert.equal(screen.queryByText("No queues"), null);
});
