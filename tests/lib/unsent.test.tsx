/** Unsent work comes back as it was, and nothing in the storage can break a page. */
import assert from "node:assert/strict";
import test, { beforeEach } from "node:test";

import { STORAGE_PREFIX, readUnsent, writeUnsent } from "../../src/lib/unsent/local-store.ts";

const isText = (value: unknown): value is string => typeof value === "string";

beforeEach(() => window.localStorage.clear());

test("each piece of work has its own list, and an empty one leaves nothing behind", () => {
  writeUnsent("a", ["one", "two"]);
  writeUnsent("b", ["three"]);
  assert.deepEqual(readUnsent("a", isText), ["one", "two"]);
  writeUnsent("a", []);
  assert.deepEqual(readUnsent("a", isText), []);
  assert.equal(window.localStorage.getItem(`${STORAGE_PREFIX}a`), null);
  assert.deepEqual(readUnsent("b", isText), ["three"]);
});

test("what nobody here wrote is passed over", () => {
  for (const [stored, read] of [
    ["not json", []],
    ['{"one":1}', []],
    ['["one",2,null]', ["one"]],
  ] as const) {
    window.localStorage.setItem(`${STORAGE_PREFIX}a`, stored);
    assert.deepEqual(readUnsent("a", isText), read);
  }
});

test("storage that is full does not stop the page", () => {
  const { prototype } = window.Storage;
  const own = prototype.setItem;
  prototype.setItem = () => {
    throw new DOMException("full", "QuotaExceededError");
  };
  try {
    assert.doesNotThrow(() => writeUnsent("a", ["one"]));
  } finally {
    prototype.setItem = own;
  }
});
