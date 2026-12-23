/**
 * A seeded record's name: the panel's word while it is the shipped one, else the record's own.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { shippedName } from "../../src/lib/pages/shipped.ts";

const words = (key: string) => `word:${key}`;
const shipped = { standard: "Standard rate" };

test("a shipped record that keeps its name is called by the panel's word", () => {
  assert.equal(
    shippedName(words, "class", shipped, "standard", "Standard rate"),
    "word:class.standard",
  );
});

test("a key with no name to compare is named when the panel knows it", () => {
  assert.equal(shippedName(words, "class", shipped, "standard", undefined), "word:class.standard");
});

test("a renamed record keeps the name it was given", () => {
  assert.equal(shippedName(words, "class", shipped, "standard", "Normal"), "Normal");
});

test("a record the panel does not know is called what the server calls it, or by its key", () => {
  assert.equal(shippedName(words, "class", shipped, "reduced", "Reduced"), "Reduced");
  assert.equal(shippedName(words, "class", shipped, "reduced", null), "reduced");
  assert.equal(shippedName(words, "class", shipped, "toString", undefined), "toString");
  assert.equal(shippedName(words, "class", shipped, null, null), "");
});
