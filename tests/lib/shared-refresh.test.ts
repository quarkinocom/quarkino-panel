/**
 * Two tabs, one refresh token: the server refreshes once and both get the answer.
 */
import test from "node:test";
import assert from "node:assert/strict";

import { sharedCall } from "../../src/lib/api/session/shared-refresh.ts";

const later = <T>(value: T, ms = 10) => new Promise<T>((done) => setTimeout(() => done(value), ms));

test("callers with the same token while it runs share one call", async () => {
  let calls = 0;
  const shared = sharedCall<string>();
  const run = () => {
    calls++;
    return later("rotated");
  };
  const answers = await Promise.all([shared("old", run), shared("old", run), shared("old", run)]);
  assert.equal(calls, 1, `${calls} upstream refreshes for one token`);
  assert.deepEqual(answers, ["rotated", "rotated", "rotated"]);
});

test("a late caller with the old token inside the window gets the same answer", async () => {
  let clock = 0;
  let calls = 0;
  const shared = sharedCall<string>({ windowMs: 1000, now: () => clock });
  const run = async () => `answer-${++calls}`;
  assert.equal(await shared("old", run), "answer-1");
  clock = 999;
  assert.equal(await shared("old", run), "answer-1", "a second rotation of a used token went out");
  clock = 2000;
  assert.equal(await shared("old", run), "answer-2");
});

test("different tokens are refreshed separately", async () => {
  let calls = 0;
  const shared = sharedCall<number>();
  await Promise.all([shared("a", async () => ++calls), shared("b", async () => ++calls)]);
  assert.equal(calls, 2);
});

test("an answer that is not kept, or a throw, lets the next caller ask again", async () => {
  let calls = 0;
  const shared = sharedCall<{ ok: boolean }>({ keep: (value) => value.ok });
  await shared("t", async () => (calls++, { ok: false }));
  await shared("t", async () => (calls++, { ok: true }));
  assert.equal(calls, 2, "a refusal was replayed to a later caller");

  const failing = sharedCall<number>();
  await assert.rejects(failing("t", async () => Promise.reject(new Error("down"))));
  assert.equal(await failing("t", async () => 7), 7);
  assert.equal(failing.size, 1);
});

test("finished entries are dropped once the window has passed", async () => {
  let clock = 0;
  const shared = sharedCall<number>({ windowMs: 10, now: () => clock });
  await shared("a", async () => 1);
  await shared("b", async () => 2);
  assert.equal(shared.size, 2);
  clock = 50;
  await shared("c", async () => 3);
  assert.equal(shared.size, 1, "old tokens stayed in memory");
});
