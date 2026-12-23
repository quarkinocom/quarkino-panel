import assert from "node:assert/strict";
import test from "node:test";

import { knownWords } from "../../src/lib/pages/known-words.ts";

const words = (key: string) => `<${key}>`;
const things = knownWords("thing", ["a.one"]);

test("a known key is named by the panel, in the reader's language", () => {
  assert.equal(things.label("a.one", "One", words), "<thing.a.one.label>");
  assert.equal(things.description("a.one", "About one", words), "<thing.a.one.description>");
});

test("a key the panel does not know keeps the server's words, and no words leave the key", () => {
  assert.equal(things.label("b.two", "Two", words), "Two");
  assert.equal(things.label("b.two", undefined, words), "b.two");
  assert.equal(things.description("b.two", undefined, words), undefined);
});
