/**
 * The poller, driven without a stopwatch.
 *
 * Its clock, its timer and whether the page is visible are all injected, on
 * `RealtimeConnection`'s terms, so an hour of backoff is a loop and a hidden
 * tab is a boolean. Three fixture backends stand in for the three shapes the
 * issue asks for: one that settles, one that refuses, one that never settles.
 */
import assert from "node:assert/strict";
import test from "node:test";

import {
  DEFAULT_POLL_POLICY,
  Poller,
  pollDelay,
  type PollStatus,
  type Visibility,
} from "../../src/lib/api/polling.ts";

/** A clock and a timer queue that only move when told to. */
function harness() {
  let now = 0;
  let timers: { at: number; run: () => void; id: number }[] = [];
  let nextId = 0;
  let hidden = false;
  const listeners = new Set<() => void>();

  const visibility: Visibility = {
    hidden: () => hidden,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };

  return {
    visibility,
    listeners,
    now: () => now,
    schedule: (run: () => void, delay: number) => {
      const id = nextId++;
      timers.push({ at: now + delay, run, id });
      return () => {
        timers = timers.filter((timer) => timer.id !== id);
      };
    },
    get timers() {
      return timers.length;
    },
    /** The next wait, run, and every answer it produced drained. */
    async step(): Promise<number | null> {
      const [first] = [...timers].sort((a, b) => a.at - b.at);
      if (!first) return null;
      timers = timers.filter((timer) => timer !== first);
      const waited = first.at - now;
      now = first.at;
      first.run();
      await drain();
      return waited;
    },
    async hide(value: boolean) {
      hidden = value;
      for (const listener of [...listeners]) listener();
      await drain();
    },
  };
}

async function drain() {
  for (let hop = 0; hop < 5; hop++) await Promise.resolve();
}

/** A backend whose answers are scripted, and a count of how often it was asked. */
function backend(answers: (() => unknown)[], then: () => unknown = () => ({ state: "RUNNING" })) {
  let asked = 0;
  return {
    get asked() {
      return asked;
    },
    tick: async () => {
      const answer = answers[asked] ?? then;
      asked += 1;
      return answer();
    },
  };
}

const done = (value: unknown) => (value as { state: string }).state !== "RUNNING";

function poller(
  h: ReturnType<typeof harness>,
  tick: () => Promise<unknown>,
  statuses: PollStatus[] = [],
) {
  return new Poller({
    tick,
    settled: done,
    onStatus: (status) => statuses.push(status),
    schedule: h.schedule,
    now: h.now,
    visibility: h.visibility,
  });
}

test("the wait grows by the backoff and stops at the ceiling", () => {
  const waits = Array.from({ length: 10 }, (_, attempt) => pollDelay(attempt));
  assert.deepEqual(waits, [2000, 3000, 4500, 6750, 10125, 15188, 22781, 30000, 30000, 30000]);
});

test("work that settles is asked about until it does, and then not again", async () => {
  const h = harness();
  const api = backend([
    () => ({ state: "RUNNING" }),
    () => ({ state: "RUNNING" }),
    () => ({ state: "READY" }),
  ]);
  const statuses: PollStatus[] = [];
  const p = poller(h, api.tick, statuses);
  p.start();
  await drain();
  assert.equal(api.asked, 1, "the first ask is immediate");
  assert.equal(await h.step(), 2000);
  assert.equal(await h.step(), 3000);
  assert.equal(api.asked, 3);
  assert.deepEqual(statuses, ["polling", "settled"]);
  assert.equal(h.timers, 0);
  assert.equal(h.listeners.size, 0, "a settled poll still listening for visibility is a leak");
});

test("work that finished badly is settled too — the answer says which", async () => {
  const h = harness();
  const api = backend([() => ({ state: "FAILED" })]);
  const p = poller(h, api.tick);
  p.start();
  await drain();
  assert.equal(p.status, "settled");
});

test("a request refused on its merits stops the poll, because asking again cannot change it", async () => {
  const h = harness();
  const api = backend([
    () => ({ state: "RUNNING" }),
    () => {
      throw { code: "NOT_FOUND", message: "", status: 404 };
    },
  ]);
  const p = poller(h, api.tick);
  p.start();
  await drain();
  await h.step();
  assert.equal(p.status, "failed");
  assert.equal(h.timers, 0);
});

test("a dropped connection is transient, and the next ask is the retry", async () => {
  const h = harness();
  const api = backend([
    () => {
      throw { code: "NETWORK_ERROR", message: "", status: 0 };
    },
    () => ({ state: "READY" }),
  ]);
  const p = poller(h, api.tick);
  p.start();
  await drain();
  assert.equal(p.status, "polling");
  assert.equal(await h.step(), 2000);
  assert.equal(p.status, "settled");
});

test("work that never settles is given up on at the ceiling, and says so", async () => {
  const h = harness();
  const api = backend([]);
  const p = poller(h, api.tick);
  p.start();
  await drain();
  let elapsed = 0;
  let waited: number | null;
  while ((waited = await h.step()) !== null) elapsed += waited;
  assert.equal(p.status, "gave-up");
  assert.ok(elapsed <= DEFAULT_POLL_POLICY.giveUpAfterMs, `${elapsed}ms`);
  // Past the first few minutes it asks twice a minute, not every two seconds.
  assert.ok(api.asked < 130, `asked ${api.asked} times in an hour`);
  assert.equal(h.timers, 0);
});

test("a hidden page is not asked for, and showing it asks at once", async () => {
  const h = harness();
  const api = backend([]);
  const statuses: PollStatus[] = [];
  const p = poller(h, api.tick, statuses);
  p.start();
  await drain();
  await h.step();
  await h.step();
  assert.equal(api.asked, 3);

  await h.hide(true);
  assert.equal(p.status, "paused");
  assert.equal(h.timers, 0, "a paused poll must not have a wait scheduled");
  assert.equal(await h.step(), null);
  assert.equal(api.asked, 3);

  await h.hide(false);
  assert.equal(api.asked, 4, "coming back asks immediately, not after the backoff");
  assert.deepEqual(statuses, ["polling", "paused", "polling"]);
});

test("a poll started on a hidden page waits for it to be shown", async () => {
  const h = harness();
  await h.hide(true);
  const api = backend([() => ({ state: "READY" })]);
  const p = poller(h, api.tick);
  p.start();
  await drain();
  assert.equal(p.status, "paused");
  assert.equal(api.asked, 0);
  await h.hide(false);
  assert.equal(p.status, "settled");
});

test("an answer that arrives after stop is dropped rather than scheduling a ghost", async () => {
  const h = harness();
  let resolve!: (value: unknown) => void;
  const p = poller(h, () => new Promise((r) => (resolve = r)));
  p.start();
  p.stop();
  resolve({ state: "RUNNING" });
  await drain();
  assert.equal(p.status, "idle");
  assert.equal(h.timers, 0);
});

test("twenty start and stop cycles leave nothing behind", async () => {
  const h = harness();
  const api = backend([]);
  const p = poller(h, api.tick);
  for (let cycle = 0; cycle < 20; cycle++) {
    p.start();
    await drain();
    await h.step();
    p.stop();
  }
  assert.equal(h.timers, 0);
  assert.equal(h.listeners.size, 0);
  assert.equal(p.pending, false);
  assert.equal(p.status, "idle");
});
