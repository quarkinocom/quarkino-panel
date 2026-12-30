/**
 * Live connections: what the screen does with the one answer it reads.
 */
import assert from "node:assert/strict";
import test, { afterEach } from "node:test";
import * as React from "react";
import { screen, within } from "@testing-library/react";

import { MOBILE_QUERY } from "../../src/hooks/useMediaQuery.ts";

import { getRealtimeOverview } from "../../src/lib/api/generated/quarkino-operations.ts";
import { RealtimeScreen } from "../../src/screens/realtime/RealtimeScreen.tsx";
import { setMediaQuery } from "../support/dom.ts";
import { refusal, renderScreen } from "../support/screen.tsx";

afterEach(() => setMediaQuery(MOBILE_QUERY, false));

const as = { permissions: ["realtime.*"] };
const page = <RealtimeScreen view="overview" />;

test("the figures, the processes and the rules are drawn from the answer", async () => {
  const { sent } = renderScreen(page, as);
  const table = await screen.findByRole("table", { name: "Processes" });
  assert.ok(within(table).getByText("host-a · pid 41"));
  assert.ok(within(table).getByText("This process"));
  assert.ok(within(table).getByText("worker"));
  assert.ok(screen.getByText("Published last hour"));
  assert.ok(screen.getByText("Rules for a new connection"));
  assert.ok(screen.getAllByText("kernel.inbox").length > 0);
  assert.ok(screen.getByText("Experimental"));
  // A read, and nothing is written from here.
  assert.deepEqual(
    sent.map(({ method, path }) => `${method} ${path}`),
    [`GET ${getRealtimeOverview.path}`],
  );
});

const bare = (enabled: boolean) => ({
  enabled,
  complete: false,
  processes: [],
  totals: {
    processes: 0,
    connections: 0,
    byTransport: { sse: 0, ws: 0 },
    byKind: [],
    lastHour: {
      droppedFeatureOff: 0,
      droppedSlowReader: 0,
      droppedStoreUnreachable: 0,
      laggingDisconnects: 0,
      published: 0,
      refusedPerPerson: 0,
      refusedPerProcess: 0,
    },
  },
  settings: {
    maxConnectionsPerUser: 5,
    maxConnectionsPerProcess: 100,
    maxTopicsPerConnection: 10,
    heartbeatSeconds: 25,
    maxConnectionMinutes: 60,
    recheckSeconds: 60,
  },
});

test("a partial answer says that only this server is seen", async () => {
  renderScreen(page, {
    ...as,
    answer: ({ method, path }) => {
      if (method !== "GET" || path !== getRealtimeOverview.path) return null;
      return {
        ok: true,
        status: 200,
        body: bare(true),
      };
    },
  });
  assert.ok(await screen.findByText(/the totals are not complete/));
  assert.ok(screen.getByText("No process has reported"));
  assert.ok(screen.getByText("No subscriptions"));
});

test("a feature that is off reads as absent, not as a failure", async () => {
  renderScreen(page, { ...as, answer: () => refusal(404, "NOT_FOUND", "There is no such page.") });
  assert.ok(await screen.findByText("There is no such page."));
  assert.ok(screen.queryByRole("table") === null);
});

test("a refused read is refused, with no way to try again", async () => {
  renderScreen(page, { ...as, answer: () => refusal(403, "FORBIDDEN", "Not yours.") });
  assert.ok(await screen.findByText("Not yours."));
  assert.ok(screen.queryByRole("button", { name: /again|retry/i }) === null);
});

test("the screen is Persian for a Persian reader", async () => {
  renderScreen(page, { ...as, locale: "fa" });
  assert.ok(await screen.findByRole("table", { name: "فرایندها" }));
  assert.ok(screen.getByText("قواعد اتصال تازه"));
});

test("in Persian, every count and limit is in Persian digits", async () => {
  renderScreen(page, { ...as, locale: "fa" });
  await screen.findByRole("table");
  const text = document.body.textContent ?? "";
  // The rules' limits came out as bare Latin numbers beside Persian labels.
  assert.ok(
    text.includes("۲۰۰۰") || text.includes("۲٬۰۰۰"),
    "the process limit is not in Persian digits",
  );
  assert.ok(!/\b2000\b/.test(text), "a limit shows in Latin digits");
});

test("SSE and WebSocket are one card, the first figure first", async () => {
  renderScreen(page, as);
  await screen.findByText("SSE / WebSocket");
  const pairs = [...document.querySelectorAll("[dir=ltr]")].map((one) => one.textContent);
  assert.ok(pairs.includes("118 / 24"), `no pair in ${pairs.join(", ")}`);
  assert.equal(screen.queryByText("WebSocket"), null);
});

test("slow readers are a warning chip, and only when there are any", async () => {
  renderScreen(page, as);
  const chip = await screen.findByText("Slow readers: 12");
  assert.ok(chip.closest("[class*=warning]"), "the slow readers are not a warning");
});

test("on a phone each process is a card, and the reload is a quiet button in the heading", async () => {
  setMediaQuery(MOBILE_QUERY, true);
  renderScreen(page, as);
  const list = await screen.findByRole("list", { name: "Processes" });
  assert.equal(screen.queryByRole("table", { name: "Processes" }), null);
  const first = within(list).getByText("host-a · pid 41").closest("li")!;
  assert.ok(within(first).getByText("This process"));
  assert.ok(within(first).getByText("api"));
  assert.ok(within(first).getByText("Connections: 88"));
  assert.ok(within(first).getByText("Topics: 90"));
  const reload = screen.getByRole("button", { name: "Reload" });
  assert.doesNotMatch(reload.className, /bg-primary\b/);
});

test("in Persian, a process's id is in Persian digits and not grouped", async () => {
  renderScreen(page, { ...as, locale: "fa" });
  const table = await screen.findByRole("table");
  assert.ok(within(table).getByText("host-a · pid ۴۱"));
  const pairs = [...document.querySelectorAll("[dir=ltr]")].map((one) => one.textContent);
  assert.ok(pairs.includes("۱۱۸ / ۲۴"), `no Persian pair in ${pairs.join(", ")}`);
});

test("switched off, the page says so and leads to the features, with no figures", async () => {
  renderScreen(page, {
    permissions: [...as.permissions, "features.*"],
    answer: ({ path }) =>
      path === getRealtimeOverview.path ? { ok: true, status: 200, body: bare(false) } : null,
  });
  assert.ok(await screen.findByText("Live connections are off"));
  const link = screen.getByRole("link", { name: "Go to Features" });
  assert.equal(link.getAttribute("href"), "/system/features");
  assert.equal(screen.queryByText("Processes"), null);
});
