/**
 * Live connections: what the screen does with the one answer it reads.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { screen, within } from "@testing-library/react";

import { getRealtimeOverview } from "../../src/lib/api/generated/quarkino-operations.ts";
import { RealtimeScreen } from "../../src/screens/realtime/RealtimeScreen.tsx";
import { refusal, renderScreen } from "../support/screen.tsx";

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

test("a partial answer says only one process reported", async () => {
  renderScreen(page, {
    ...as,
    answer: ({ method, path }) => {
      if (method !== "GET" || path !== getRealtimeOverview.path) return null;
      return {
        ok: true,
        status: 200,
        body: {
          enabled: false,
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
        },
      };
    },
  });
  assert.ok(await screen.findByText("Only one process reported"));
  assert.ok(screen.getByText("Live connections are switched off"));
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
