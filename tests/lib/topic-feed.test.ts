/**
 * One stream for many topics: what its frames say, when it comes back and when an answer
 * means there is none.
 */
import assert from "node:assert/strict";
import test from "node:test";

import {
  eventReader,
  TopicFeed,
  type TopicEvent,
  type TopicFeedOptions,
} from "../../src/lib/realtime/topic-feed.ts";

const frame = (name: string, data: unknown, id?: string) =>
  `${id ? `id: ${id}\n` : ""}event: ${name}\ndata: ${JSON.stringify(data)}\n\n`;
const streamed = (...frames: string[]) =>
  new Response(frames.join(""), {
    headers: { "content-type": "text/event-stream; charset=utf-8" },
  });
const refused = (status: number, headers: Record<string, string> = {}) =>
  new Response("{}", { status, headers: { "content-type": "application/json", ...headers } });
const settled = () => new Promise((resolve) => setTimeout(resolve, 5));

/** A feed whose answers are given in turn, and whose waits are only written down. */
function feeding(answers: (Response | Error | null)[], more: Partial<TopicFeedOptions> = {}) {
  const events: TopicEvent[] = [];
  const cursors: (string | undefined)[] = [];
  const live: boolean[] = [];
  const waits: { run: () => void; delay: number }[] = [];
  const feed = new TopicFeed({
    open: async (cursor) => {
      cursors.push(cursor);
      const next = answers.shift() ?? null;
      if (next instanceof Error) throw next;
      return next;
    },
    onEvent: (event) => events.push(event),
    onLive: (now) => live.push(now),
    schedule: (run, delay) => {
      waits.push({ run, delay });
      return () => {};
    },
    ...more,
  });
  return { feed, events, cursors, live, waits };
}

test("a stream cut anywhere is read as the same events, and a keep-alive is nothing", () => {
  const read = eventReader();
  const whole = `retry: 3000\n\n: hb\n\n${frame("delta", { topic: "a:1", data: { n: 1 } }, "c1")}`;
  const events = [...whole].flatMap((letter) => read(letter));
  assert.deepEqual(events, [{ id: "c1", name: "delta", data: { topic: "a:1", data: { n: 1 } } }]);
  assert.deepEqual(eventReader()("event: x\r\ndata: 1\r\n\r\n"), [{ name: "x", data: 1 }]);
  assert.deepEqual(eventReader()("data: {broken\n\n"), []);
});

test("it is live once it is served, and comes back from where it was", async () => {
  const { feed, events, cursors, live, waits } = feeding([
    streamed(
      frame("rt.subscribed", { topics: [] }),
      frame("message", { topic: "a:1", offset: 1, data: { seq: 4 } }, "c1"),
      frame("rt.shutdown", { retryMs: 1234 }),
    ),
    streamed(frame("rt.subscribed", { topics: [] })),
  ]);
  feed.start();
  await settled();
  assert.deepEqual(events, [{ topic: "a:1", name: "message", data: { seq: 4 } }]);
  assert.deepEqual(live, [true, false]);
  assert.equal(waits[0]!.delay, 1234);
  waits[0]!.run();
  await settled();
  assert.deepEqual(cursors, [undefined, "c1"]);
  feed.stop();
});

test("a topic that cannot be continued is said, to be read again", async () => {
  const reset: string[] = [];
  const { feed } = feeding([streamed(frame("rt.reset", { topic: "a:1" }))], {
    onReset: (topic) => reset.push(topic),
  });
  feed.start();
  await settled();
  assert.deepEqual(reset, ["a:1"]);
  feed.stop();
});

test("an answer that there is no stream is final, and a server that is away is not", async () => {
  for (const answer of [refused(403), refused(404), Response.json({}), null]) {
    const { feed, live, waits } = feeding([answer]);
    feed.start();
    await settled();
    assert.deepEqual([live, waits.length], [[], 0]);
  }
  const away = feeding([new Error("no network")]);
  away.feed.start();
  await settled();
  assert.equal(away.waits.length, 1);
  const busy = feeding([refused(429, { "retry-after": "30" })]);
  busy.feed.start();
  await settled();
  assert.equal(busy.waits[0]!.delay, 30_000);
});

test("a session that ran out is renewed before it is asked again", async () => {
  let renewed = 0;
  const { feed, waits } = feeding([refused(401)], {
    renew: async () => {
      renewed += 1;
    },
  });
  feed.start();
  await settled();
  assert.deepEqual([renewed, waits.length], [1, 1]);
  feed.stop();
});

test("stopped, it asks for nothing more", async () => {
  const { feed, waits } = feeding([streamed(frame("rt.subscribed", {}))]);
  feed.start();
  feed.stop();
  await settled();
  assert.equal(waits.length, 0);
});
