/**
 * Every entry can be reached by a one-word search.
 *
 * `catalog_search` scores an exact keyword at full strength and a word inside
 * a multi-word keyword a tier lower, so a one-word query reaches an entry at
 * full strength only through a single-word keyword. Five entries had none, and
 * 27 had fewer than `KEYWORD_FLOOR` besides their own name.
 */
import test from "node:test";
import assert from "node:assert/strict";

import { KEYWORD_FLOOR, checkKeywords } from "../../scripts/catalog-rules.mjs";
import { catalogMeta } from "../../src/catalog/meta.ts";

const entry = (name: string, keywords: string[]) => ({ name, keywords });

test("every entry in the catalogue clears the floor", () => {
  assert.deepEqual(catalogMeta.flatMap(checkKeywords), []);
});

test("phrases alone do not clear it, however many there are", () => {
  const phrases = entry("RecordActions", [
    "row actions",
    "overflow menu",
    "three dots",
    "kebab menu",
  ]);
  assert.equal(checkKeywords(phrases).length, 1);
});

test("the entry's own name is not one of the words", () => {
  const named = entry("Toolbar", ["toolbar", "actions", "tooltip"]);
  assert.equal(checkKeywords(named).length, 1, "toolbar is the name tier's, not a keyword");
  assert.deepEqual(
    checkKeywords(entry("Toolbar", ["toolbar", "actions", "tooltip", "formatting"])),
    [],
  );
});

test(`${KEYWORD_FLOOR} single words clear it, beside any number of phrases`, () => {
  assert.deepEqual(
    checkKeywords(entry("Stepper", ["wizard", "steps", "onboarding", "step 2 of 4"])),
    [],
  );
  assert.equal(checkKeywords(entry("Stepper", ["wizard", "steps", "step 2 of 4"])).length, 1);
});
