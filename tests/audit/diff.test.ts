import assert from "node:assert/strict";
import { test } from "node:test";

import { LONG_TEXT_CHARS, diffChange, diffWords } from "../../src/lib/audit/diff.ts";

const change = (before: string | null, after: string | null, recorded = true) => ({
  before,
  after,
  recorded,
});

test("a change with no values kept is its own kind, not an empty diff", () => {
  // "changed from nothing to nothing" is a different claim from "we did not
  // keep it", and the second is the one the affected person is asking about.
  assert.deepEqual(diffChange(change(null, null, false)), { kind: "unrecorded" });
  // Even with values present: the flag is the server telling us not to trust
  // them as the whole story.
  assert.equal(diffChange(change("a", "b", false)).kind, "unrecorded");
});

test("a short value is a scalar, shown as two values", () => {
  const result = diffChange(change("draft", "published"));
  assert.deepEqual(result, { kind: "scalar", before: "draft", after: "published" });
});

test("null is kept as null, not turned into an empty string", () => {
  // A field that was unset and now has a value is not a field that was "".
  const result = diffChange(change(null, "x"));
  assert.deepEqual(result, { kind: "scalar", before: null, after: "x" });
});

test("JSON either side is compared per key, not as two walls of text", () => {
  const result = diffChange(change('{"name":"A","qty":1}', '{"name":"A","qty":2,"note":"new"}'));

  assert.equal(result.kind, "structured");
  if (result.kind !== "structured") return;
  assert.deepEqual(
    result.rows.map((row) => [row.key, row.changed]),
    [
      ["name", false],
      ["qty", true],
      ["note", true],
    ],
  );
  // A key only one side has still appears, with the other side null.
  assert.equal(result.rows[2].before, null);
});

test("a string that merely looks structured is not forced into a tree", () => {
  // The panel is inferring here, so it must be wrong quietly rather than
  // confidently: an unparseable value stays the value it is.
  assert.equal(diffChange(change("{not json", "{still not")).kind, "scalar");
  assert.equal(diffChange(change("hello", "world")).kind, "scalar");
});

test("a long value is diffed by word", () => {
  const before = `${"word ".repeat(30)}alpha`;
  const after = `${"word ".repeat(30)}beta`;
  assert.ok(before.length > LONG_TEXT_CHARS);

  const result = diffChange(change(before, after));
  assert.equal(result.kind, "text");
  if (result.kind !== "text") return;

  assert.ok(result.segments.some((s) => s.type === "removed" && s.value.includes("alpha")));
  assert.ok(result.segments.some((s) => s.type === "added" && s.value.includes("beta")));
});

test("the segments reassemble into the two originals exactly", () => {
  // The property that makes a diff trustworthy: neither side may gain or lose
  // a character. Whitespace rides with its word for exactly this reason.
  const before = "the quick brown fox jumps over the lazy dog";
  const after = "the quick red fox leaps over a lazy dog";
  const segments = diffWords(before, after);

  const rebuiltBefore = segments
    .filter((s) => s.type !== "added")
    .map((s) => s.value)
    .join("");
  const rebuiltAfter = segments
    .filter((s) => s.type !== "removed")
    .map((s) => s.value)
    .join("");

  assert.equal(rebuiltBefore, before);
  assert.equal(rebuiltAfter, after);
});

test("an unchanged long value produces no marked segments", () => {
  const text = "word ".repeat(40);
  const result = diffChange(change(text, text));
  assert.equal(result.kind, "text");
  if (result.kind !== "text") return;
  assert.ok(result.segments.every((s) => s.type === "same"));
});
