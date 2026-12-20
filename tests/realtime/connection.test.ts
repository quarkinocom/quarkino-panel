/**
 * The connection lifecycle, which is where the leaks and the security
 * findings both live.
 *
 * `window-manager` is blunt about it: verify teardown by opening and closing
 * repeatedly rather than by reading the code. That is only possible because
 * the socket is a seam — the same reason `Transport` is one — so these drive a
 * fake socket and a fake clock and check the two claims that matter: **a fresh
 * token every attempt**, and **nothing left behind when it stops**.
 */
import test from "node:test";
import assert from "node:assert/strict";

import {
  RealtimeConnection,
  backoffDelay,
  type ConnectionStatus,
  type SocketLike,
} from "../../src/lib/realtime/connection.ts";

/** A socket that does nothing until a test tells it to. */
class FakeSocket implements SocketLike {
  onopen: ((event: unknown) => void) | null = null;
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onerror: ((event: unknown) => void) | null = null;
  onclose: ((event: unknown) => void) | null = null;
  closed = false;

  readonly url: string;

  constructor(url: string) {
    this.url = url;
  }

  close(): void {
    this.closed = true;
  }

  open(): void {
    this.onopen?.({});
  }
  message(data: string): void {
    this.onmessage?.({ data });
  }
  /** What a dropped connection looks like from the outside. */
  drop(): void {
    this.onclose?.({});
  }
}

/** A clock a test advances by hand, so backoff is verified without waiting for it. */
function fakeClock() {
  const pending: Array<{ run: () => void; delay: number }> = [];
  return {
    pending,
    schedule: (run: () => void, delay: number) => {
      const entry = { run, delay };
      pending.push(entry);
      return () => {
        const at = pending.indexOf(entry);
        if (at !== -1) pending.splice(at, 1);
      };
    },
    flush() {
      const next = pending.shift();
      next?.run();
    },
  };
}

function harness(options: { failResolve?: number; maxAttempts?: number } = {}) {
  const sockets: FakeSocket[] = [];
  const urls: string[] = [];
  const statuses: ConnectionStatus[] = [];
  const messages: string[] = [];
  const clock = fakeClock();
  let resolveCalls = 0;

  const connection = new RealtimeConnection({
    resolve: async () => {
      resolveCalls += 1;
      if (options.failResolve && resolveCalls <= options.failResolve) throw new Error("no token");
      // A different URL each time is how the test proves the token was fresh.
      const url = `wss://example.test/stream?token=one-shot-${resolveCalls}`;
      urls.push(url);
      return url;
    },
    onMessage: (data) => messages.push(data),
    onStatus: (status) => statuses.push(status),
    socketFactory: (url) => {
      const socket = new FakeSocket(url);
      sockets.push(socket);
      return socket;
    },
    maxAttempts: options.maxAttempts,
    schedule: clock.schedule,
  });

  return { connection, sockets, urls, statuses, messages, clock, calls: () => resolveCalls };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

test("connecting asks for a token and opens the URL it was given", async () => {
  const h = harness();
  h.connection.start();
  await settle();
  assert.equal(h.calls(), 1);
  assert.equal(h.sockets.length, 1);
  assert.equal(h.sockets[0].url, h.urls[0]);

  h.sockets[0].open();
  assert.equal(h.connection.status, "open");
  h.sockets[0].message("line one");
  assert.deepEqual(h.messages, ["line one"]);
});

test("every reconnect asks for a fresh token", async () => {
  // One-shot means one shot. Reusing a token is both broken and a security
  // finding, and caching the URL caches the token inside it.
  const h = harness();
  h.connection.start();
  await settle();
  h.sockets[0].open();

  h.sockets[0].drop();
  h.clock.flush();
  await settle();

  assert.equal(h.calls(), 2, "reconnected without asking for a new token");
  assert.notEqual(h.urls[0], h.urls[1]);
  assert.equal(h.sockets[1].url, h.urls[1]);
});

test("backoff grows and is jittered", () => {
  // Without jitter every open panel reconnects on the same schedule and
  // arrives together — the retry storm that keeps the gateway down.
  const low = backoffDelay(3, () => 0);
  const high = backoffDelay(3, () => 1);
  assert.ok(high > low, "no jitter window at all");
  assert.ok(backoffDelay(1, () => 1) < backoffDelay(4, () => 1), "delay does not grow");
  assert.ok(backoffDelay(20, () => 1) <= 15_000, "delay is uncapped");
  assert.ok(backoffDelay(0, () => 0) > 0, "a retry must never be immediate");
});

test("it gives up and says so rather than retrying forever", async () => {
  const h = harness();
  h.connection.start();
  await settle();
  for (let i = 0; i < 8; i += 1) {
    h.sockets.at(-1)?.drop();
    h.clock.flush();
    await settle();
  }
  // A spinner that never resolves tells an operator nothing they can act on.
  assert.equal(h.connection.status, "failed");
  assert.equal(h.clock.pending.length, 0, "left a retry scheduled after giving up");
});

test("one attempt gives up on the first refusal, and never on a jittered clock", async () => {
  // The knob the primitive has always declared and nothing had ever set. It
  // is what lets a caller say *report a dead stream now* rather than in
  // somewhere between 2.5 and 30 seconds, which is what the backoff window
  // adds up to at the default of six.
  const one = harness({ failResolve: 5, maxAttempts: 1 });
  one.connection.start();
  await settle();
  assert.equal(one.connection.status, "failed", "still retrying after the limit");
  assert.equal(one.clock.pending.length, 0, "scheduled a retry it had given up on");
  assert.equal(one.calls(), 1, "asked for a second token after giving up");

  // The other direction, on the same refusal: the default keeps retrying, so
  // this is a limit being honoured rather than a failure that always happens.
  const many = harness({ failResolve: 5 });
  many.connection.start();
  await settle();
  assert.equal(many.connection.status, "reconnecting");
  assert.equal(many.clock.pending.length, 1, "gave up at the first refusal");
});

test("a token that cannot be fetched is retried like a dropped socket", async () => {
  const h = harness({ failResolve: 2 });
  h.connection.start();
  await settle();
  assert.equal(h.sockets.length, 0, "opened a socket without a token");
  h.clock.flush();
  await settle();
  h.clock.flush();
  await settle();
  assert.equal(h.sockets.length, 1, "never recovered once the token came back");
});

test("suspending closes the socket; resuming asks again", async () => {
  // A suspended stream that keeps its connection is a connection nobody is
  // reading, which is the whole cost this lifecycle controls.
  const h = harness();
  h.connection.start();
  await settle();
  h.sockets[0].open();

  h.connection.suspend();
  assert.equal(h.sockets[0].closed, true);
  assert.equal(h.connection.status, "closed");
  assert.equal(h.clock.pending.length, 0, "a suspended connection left a retry pending");

  h.connection.resume();
  await settle();
  assert.equal(h.calls(), 2, "resumed on a stale token");
  assert.equal(h.sockets.length, 2);
});

test("stopping tears everything down and cannot reconnect afterwards", async () => {
  const h = harness();
  h.connection.start();
  await settle();
  const socket = h.sockets[0];
  socket.open();

  h.connection.stop();
  assert.equal(socket.closed, true);
  // Handlers detached before closing, or the close handler schedules a
  // reconnect for a connection that was deliberately torn down.
  assert.equal(socket.onclose, null);
  assert.equal(socket.onmessage, null);

  socket.drop();
  await settle();
  assert.equal(h.sockets.length, 1, "a torn-down connection came back");
  assert.equal(h.clock.pending.length, 0);
});

test("twenty start-and-stop cycles leave nothing scheduled", async () => {
  const h = harness();
  for (let i = 0; i < 20; i += 1) {
    h.connection.start();
    await settle();
    h.connection.stop();
  }
  assert.equal(h.clock.pending.length, 0);
  assert.equal(
    h.sockets.filter((socket) => !socket.closed).length,
    0,
    "left a socket open after a stop",
  );
});

/* ---- The buffer ---------------------------------------------------------- */

test("the buffer drops from the head, not the tail", async () => {
  const { LineBuffer, searchLines } = await import("../../src/lib/realtime/buffer.ts");
  const buffer = new LineBuffer(3);
  buffer.push(["a", "b", "c", "d", "e"]);
  // The end of a log is the part somebody is watching. A buffer that filled up
  // and stopped accepting would look exactly like a stream that died.
  assert.deepEqual(
    buffer.all().map((line) => line.text),
    ["c", "d", "e"],
  );
  assert.equal(buffer.droppedCount(), 2, "a viewer cannot say what it dropped");
  void searchLines;
});

test("sequence numbers stay unique across a clear", async () => {
  const { LineBuffer } = await import("../../src/lib/realtime/buffer.ts");
  const buffer = new LineBuffer(10);
  buffer.push(["a", "b"]);
  const before = buffer.all().map((line) => line.seq);
  buffer.clear();
  buffer.push(["c"]);
  // A cleared view is not a new stream. Reusing a number would make two
  // different lines share a React key, which renders the wrong one.
  assert.equal(before.includes(buffer.all()[0].seq), false);
  assert.equal(buffer.droppedCount(), 0);
});

test("search is a substring, not a pattern", async () => {
  const { LineBuffer, searchLines } = await import("../../src/lib/realtime/buffer.ts");
  const buffer = new LineBuffer(10);
  buffer.push(["INFO ready", "ERROR failed", "info again"]);
  assert.deepEqual(
    searchLines(buffer.all(), "info").map((line) => line.text),
    ["INFO ready", "info again"],
  );
  // A user-supplied expression runs over the whole buffer on every keystroke,
  // and a pathological one hangs the tab.
  assert.deepEqual(
    searchLines(buffer.all(), "(").map((line) => line.text),
    [],
  );
  assert.equal(searchLines(buffer.all(), "  ").length, 3, "blank is not a filter");
});

test("search folds like every other search box — a Persian keyboard's digits find a log line", async () => {
  const { LineBuffer, searchLines } = await import("../../src/lib/realtime/buffer.ts");
  const buffer = new LineBuffer(10);
  buffer.push(["GET /health 200", "GET /records 503 upstream timeout"]);
  // This box was `toLowerCase()` while every other search in the panel
  // folded, so it was the one a `fa` keyboard could not search by number.
  assert.deepEqual(
    searchLines(buffer.all(), "۵۰۳").map((line) => line.text),
    ["GET /records 503 upstream timeout"],
  );
  // Asked twice, answered the same: the folded form is cached per line.
  assert.equal(searchLines(buffer.all(), "٥٠٣").length, 1);
});
