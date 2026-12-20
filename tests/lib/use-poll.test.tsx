import assert from "node:assert/strict";
import test from "node:test";

/**
 * `usePoll` in a component: the asking goes through the TanStack query
 * under its status key, and a component that unmounts stops asking.
 *
 * The policy is milliseconds rather than seconds, so this runs on real timers
 * in well under a second; the backoff itself is `polling.test.ts`'s, driven
 * without a clock at all.
 */
import * as React from "react";
import { act } from "@testing-library/react";

import { renderPanel } from "../support/render.tsx";
import { ApiProvider } from "../../src/lib/api/react/ApiProvider.tsx";
import { usePoll } from "../../src/lib/api/react/usePoll.ts";
import { queryKeys } from "../../src/lib/api/query-keys.ts";
import type { ApiClient } from "../../src/lib/api/transport.ts";

const FAST = { intervalMs: 5, backoff: 1, ceilingMs: 5, giveUpAfterMs: 10_000 };

interface Job {
  state: string;
}

/** A client whose status endpoint answers from a script, counting the asks. */
function client(answers: Job[]) {
  const asks: string[] = [];
  const api = {
    adapterName: "fixture",
    request: async ({ path }: { path: string }) => {
      asks.push(path);
      return answers[Math.min(asks.length - 1, answers.length - 1)];
    },
  } as unknown as ApiClient;
  return { api, asks };
}

function Watch({ onRender }: { onRender: (state: ReturnType<typeof usePoll<Job>>) => void }) {
  const state = usePoll<Job>("exports", "/exports/7/status", "7", {
    settled: (job) => job.state !== "RUNNING",
    policy: FAST,
  });
  onRender(state);
  return <p>{state.data?.state ?? "…"}</p>;
}

const wait = (ms: number) =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, ms));
  });

test("the poll asks until settled, and the answer is the query's, under its status key", async () => {
  const { api, asks } = client([{ state: "RUNNING" }, { state: "RUNNING" }, { state: "READY" }]);
  let last: ReturnType<typeof usePoll<Job>> | null = null;
  const { container, queryClient } = renderPanel(
    <ApiProvider client={api}>
      <Watch onRender={(state) => (last = state)} />
    </ApiProvider>,
  );
  await wait(100);
  assert.equal(asks.length, 3);
  assert.equal(container.textContent, "READY");
  assert.equal(last!.status, "settled");
  assert.deepEqual(
    queryClient.getQueryData(
      queryKeys.status({ backend: "fixture", workspace: null }, "exports", "7"),
    ),
    {
      state: "READY",
    },
  );
  await wait(30);
  assert.equal(asks.length, 3, "a settled poll asked again");
});

test("a component that unmounts stops asking", async () => {
  const { api, asks } = client([{ state: "RUNNING" }]);
  const { unmount } = renderPanel(
    <ApiProvider client={api}>
      <Watch onRender={() => {}} />
    </ApiProvider>,
  );
  await wait(40);
  const before = asks.length;
  assert.ok(before >= 2, `asked ${before} times while mounted`);
  unmount();
  await wait(40);
  assert.equal(asks.length, before);
});
