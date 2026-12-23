/**
 * Criteria 3 and 4, through the provider the panel actually mounts.
 *
 * `session.test.ts` proves `RefreshCoordinator` on its own. That was already
 * true before then and did not help, because nothing constructed one: the
 * class was right and the wiring was absent. So this test renders
 * `AppApiProvider`, takes the client it built, and drives it against a fake
 * `fetch` — the only thing faked is the network.
 */
import test from "node:test";
import assert from "node:assert/strict";
import * as React from "react";
import { QueryClient } from "@tanstack/react-query";

import { renderPanel } from "../support/render.tsx";
import { AppApiProvider } from "../../src/lib/api/react/AppApiProvider.tsx";
import { useApi } from "../../src/lib/api/react/ApiProvider.tsx";
import { createSessionRefresh } from "../../src/lib/api/react/session-refresh.ts";
import { takeSessionEnded } from "../../src/lib/api/react/session-ended.ts";
import { holdUnsavedWork } from "../../src/lib/api/react/unsaved-work.ts";
import { ApiClient, DATA_ROUTE, fetchTransport } from "../../src/lib/api/transport.ts";
import { quarkinoAdapter } from "../../src/lib/api/adapters/quarkino.ts";

interface Call {
  url: string;
  method: string;
}

/** A backend behind the data route that refuses until a refresh has happened. */
function fakeNetwork(options: { refreshSucceeds: boolean; retryStillRefused?: boolean }) {
  const calls: Call[] = [];
  let refreshed = false;
  const original = globalThis.fetch;

  globalThis.fetch = (async (input: URL | RequestInfo, init?: RequestInit) => {
    const url = new URL(String(input), "http://localhost");
    const method = init?.method ?? "GET";
    calls.push({ url: url.pathname, method });

    if (url.pathname === "/api/auth/refresh") {
      // Slow enough that three requests all arrive while it is in flight.
      await new Promise((resolve) => setTimeout(resolve, 20));
      if (!options.refreshSucceeds) {
        return Response.json(
          { error: { code: "UNAUTHORIZED", message: "", status: 401 } },
          { status: 401 },
        );
      }
      refreshed = true;
      return Response.json({ ok: true });
    }
    if (url.pathname === "/api/auth/logout") return Response.json({ ok: true });

    if (url.pathname.startsWith(`${DATA_ROUTE}/`)) {
      if (!refreshed || options.retryStillRefused) {
        return Response.json(
          { error: { code: "UNAUTHORIZED", key: "auth.access_expired", message: "expired" } },
          { status: 401 },
        );
      }
      return Response.json({ items: [{ id: url.pathname }] });
    }
    return new Response(null, { status: 404 });
  }) as typeof fetch;

  return {
    calls,
    restore: () => {
      globalThis.fetch = original;
    },
  };
}

function clientFromProvider(): ApiClient {
  let captured: ApiClient | null = null;
  function Probe() {
    captured = useApi();
    return null;
  }
  delete process.env.API_FIXTURES;
  delete process.env.NEXT_PUBLIC_API_FIXTURES;
  renderPanel(
    <AppApiProvider>
      <Probe />
    </AppApiProvider>,
  );
  assert.ok(captured, "AppApiProvider provided no client");
  return captured;
}

test("three requests that all meet an expired token produce one refresh, and all succeed", async () => {
  const net = fakeNetwork({ refreshSucceeds: true });
  try {
    const client = clientFromProvider();
    const results = await Promise.all(
      ["/admin/a", "/admin/b", "/admin/c"].map((path) =>
        client.request<{ items: { id: string }[] }>({ method: "GET", path }),
      ),
    );

    const refreshes = net.calls.filter((c) => c.url === "/api/auth/refresh").length;
    assert.equal(refreshes, 1, `${refreshes} refreshes went out for one expired session`);
    assert.deepEqual(
      results.map((r) => r.items[0]!.id),
      ["/api/backend/admin/a", "/api/backend/admin/b", "/api/backend/admin/c"],
    );
    // Every data request went to the panel's own origin, never the backend's.
    assert.ok(net.calls.every((c) => c.url.startsWith("/api/")));
  } finally {
    net.restore();
  }
});

async function endedSession(options: {
  refreshSucceeds: boolean;
  retryStillRefused?: boolean;
  onHold?: () => void;
}) {
  const net = fakeNetwork(options);
  const queryClient = new QueryClient();
  queryClient.setQueryData(["someone-else's-answer"], { secret: true });
  const navigations: string[] = [];
  window.history.pushState({}, "", "/users?status=active");

  try {
    const client = new ApiClient({
      baseUrl: DATA_ROUTE,
      adapter: quarkinoAdapter,
      transport: fetchTransport,
      fallbackMessage: "fallback",
      refresh: createSessionRefresh(queryClient, {
        navigate: (path) => navigations.push(path),
        onHold: options.onHold,
      }),
    });

    await assert.rejects(client.request({ method: "GET", path: "/admin/users" }));
    // `endSession` is fired and forgotten by the coordinator; let it finish.
    await new Promise((resolve) => setTimeout(resolve, 30));

    return { net, queryClient, navigations };
  } finally {
    net.restore();
  }
}

test("a refresh that fails ends the session: cache cleared, cookies cleared, back via sign-in to this page", async () => {
  const { net, queryClient, navigations } = await endedSession({ refreshSucceeds: false });

  assert.equal(queryClient.getQueryData(["someone-else's-answer"]), undefined);
  assert.ok(net.calls.some((c) => c.url === "/api/auth/logout" && c.method === "POST"));
  // Reloading the current page is what lets `proxy.ts` record it as the
  // return-to target on its way to `/signin`.
  assert.deepEqual(navigations, ["/users?status=active"]);
  // The sign-in page is left a note, so the operator is told why they are there.
  assert.equal(takeSessionEnded(), true);
  assert.equal(takeSessionEnded(), false, "the note is read once");
});

test("a second 401 after a successful refresh ends the session instead of looping", async () => {
  const { net, navigations } = await endedSession({
    refreshSucceeds: true,
    retryStillRefused: true,
  });

  const refreshes = net.calls.filter((c) => c.url === "/api/auth/refresh").length;
  assert.equal(refreshes, 1, "a refused retry must not refresh again");
  assert.deepEqual(navigations, ["/users?status=active"]);
});

test("a session that ends under unsaved input keeps the page: signed out, nothing cleared, nowhere navigated", async () => {
  const release = holdUnsavedWork();
  let held = 0;
  let kept: QueryClient | undefined;
  try {
    const { net, queryClient, navigations } = await endedSession({
      refreshSucceeds: false,
      onHold: () => (held += 1),
    });

    kept = queryClient;
    assert.equal(held, 1, "the shell was not told the page is being kept");
    assert.deepEqual(navigations, [], "the page was thrown away with the form on it");
    // The answers on screen stay until the operator decides: clearing them
    // would refetch every query on the page into a 401.
    assert.deepEqual(queryClient.getQueryData(["someone-else's-answer"]), { secret: true });
    // Signed out on the server all the same, or `/signin` in another tab would
    // bounce straight back out on a cookie that still exists.
    assert.ok(net.calls.some((c) => c.url === "/api/auth/logout" && c.method === "POST"));
  } finally {
    // The test's own tidy-up, not the behaviour under test: an uncleared cache
    // holds a five-minute garbage-collection timer, and the run never exits.
    kept?.clear();
    release();
  }
});

test("released input no longer holds the page", async () => {
  holdUnsavedWork()();
  let held = 0;
  const { navigations } = await endedSession({ refreshSucceeds: false, onHold: () => (held += 1) });
  assert.equal(held, 0);
  assert.deepEqual(navigations, ["/users?status=active"]);
});

test("two tabs with one expired session refresh one after the other, never together", async () => {
  // Both present the refresh token from the cookie they share. Together, the
  // second replays a token the first has just retired, which the backend reads
  // as theft and answers by revoking every session the operator has.
  let turn: Promise<void> = Promise.resolve();
  const lock = (run: () => Promise<void>) => (turn = turn.then(run, run));

  let running = 0;
  let most = 0;
  let refreshes = 0;
  const original = globalThis.fetch;
  globalThis.fetch = (async () => {
    refreshes++;
    most = Math.max(most, ++running);
    await new Promise((resolve) => setTimeout(resolve, 10));
    running--;
    return Response.json({ ok: true });
  }) as typeof fetch;

  try {
    const tabs = [0, 1].map(() => createSessionRefresh(new QueryClient(), { lock }));
    assert.deepEqual(await Promise.all(tabs.map((tab) => tab.ensureFreshSession())), [true, true]);
    assert.equal(refreshes, 2);
    assert.equal(most, 1, "two refreshes were in flight at once");
  } finally {
    globalThis.fetch = original;
  }
});

test("the lock is the browser's own, under one name for every tab", async () => {
  const names: string[] = [];
  const original = globalThis.fetch;
  globalThis.fetch = (async () => Response.json({ ok: true })) as typeof fetch;
  Object.defineProperty(navigator, "locks", {
    configurable: true,
    value: {
      request: (name: string, run: () => Promise<void>) => {
        names.push(name);
        return run();
      },
    },
  });
  try {
    assert.equal(await createSessionRefresh(new QueryClient()).ensureFreshSession(), true);
    assert.deepEqual(names, ["panel-session-refresh"]);
  } finally {
    globalThis.fetch = original;
    Reflect.deleteProperty(navigator, "locks");
  }
});
