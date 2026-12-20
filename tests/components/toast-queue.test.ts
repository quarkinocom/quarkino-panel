import assert from "node:assert/strict";
import test from "node:test";

import { admit, type QueuedEntry } from "../../src/components/ui/toast-queue.ts";

/** The cap's one decision, without a DOM. */

const entry = (id: number, extra: Partial<QueuedEntry> = {}): QueuedEntry => ({
  id,
  open: true,
  ...extra,
});
const openIds = (queue: readonly QueuedEntry[]) =>
  queue.filter((item) => item.open).map((item) => item.id);

test("under the limit, a card joins and nothing leaves", () => {
  assert.deepEqual(openIds(admit([entry(1), entry(2)], entry(3), 3)), [1, 2, 3]);
});

test("over the limit, the oldest open card leaves first", () => {
  const queue = admit([entry(1), entry(2), entry(3)], entry(4), 3);
  assert.deepEqual(openIds(queue), [2, 3, 4]);
  // It leaves rather than vanishing: still queued, closed, so its exit plays.
  assert.deepEqual(
    queue.map((item) => item.id),
    [1, 2, 3, 4],
  );
});

test("a card already leaving does not count against the limit", () => {
  assert.deepEqual(
    openIds(admit([entry(1, { open: false }), entry(2), entry(3)], entry(4), 3)),
    [2, 3, 4],
  );
});

test("a pending card is passed over, and the next oldest leaves instead", () => {
  assert.deepEqual(
    openIds(admit([entry(1, { pending: true }), entry(2), entry(3)], entry(4), 3)),
    [1, 3, 4],
  );
});

test("with nothing else to put away, the stack runs over rather than lose a wait", () => {
  const all = [
    entry(1, { pending: true }),
    entry(2, { pending: true }),
    entry(3, { pending: true }),
  ];
  assert.deepEqual(openIds(admit(all, entry(4), 3)), [1, 2, 3, 4]);
});

test("the card being added is never the one that leaves", () => {
  assert.deepEqual(openIds(admit([entry(1, { pending: true })], entry(2), 1)), [1, 2]);
});

test("a limit below one is read as one", () => {
  assert.deepEqual(openIds(admit([entry(1)], entry(2), 0)), [2]);
});
