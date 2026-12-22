/**
 * The count of text messages, held to the same cases the backend holds its own
 * count to — the figure an operator sees while writing is the one the bill is
 * made of, so the two must not drift.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { smsEncodingOf, smsPartsOf } from "../../src/lib/text/sms.ts";

test("GSM-7: 160 are one part, 161 are two of 153, and 307 are three", () => {
  assert.deepEqual(smsPartsOf("a".repeat(160)), { encoding: "gsm7", units: 160, parts: 1 });
  assert.deepEqual(smsPartsOf("a".repeat(161)), { encoding: "gsm7", units: 161, parts: 2 });
  assert.equal(smsPartsOf("a".repeat(306)).parts, 2);
  assert.equal(smsPartsOf("a".repeat(307)).parts, 3);
});

test("an empty text is still one message", () => {
  assert.deepEqual(smsPartsOf(""), { encoding: "gsm7", units: 0, parts: 1 });
});

test("GSM-7's own letters keep a text in GSM-7; one other character does not", () => {
  assert.equal(smsEncodingOf("Café à 5£, ÄΔ\r\nok"), "gsm7");
  assert.equal(smsEncodingOf("Café à 5£ — no"), "ucs2");
  assert.equal(smsEncodingOf("`"), "ucs2");
  assert.deepEqual(smsPartsOf("a".repeat(100) + "س"), { encoding: "ucs2", units: 101, parts: 2 });
});

test("an extension character counts two, and is never cut between parts", () => {
  assert.deepEqual(smsPartsOf("€".repeat(80)), { encoding: "gsm7", units: 160, parts: 1 });
  assert.deepEqual(smsPartsOf("€".repeat(81)), { encoding: "gsm7", units: 162, parts: 2 });
  for (const char of ["\f", "^", "{", "}", "\\", "[", "~", "]", "|", "€"]) {
    assert.equal(smsPartsOf(char).units, 2, JSON.stringify(char));
  }
  assert.equal(smsPartsOf("a".repeat(152) + "€" + "a".repeat(152)).parts, 3);
});

test("Persian is 70 to one part and 67 to each of several", () => {
  assert.deepEqual(smsPartsOf("س".repeat(70)), { encoding: "ucs2", units: 70, parts: 1 });
  assert.deepEqual(smsPartsOf("س".repeat(71)), { encoding: "ucs2", units: 71, parts: 2 });
  assert.equal(smsPartsOf("س".repeat(134)).parts, 2);
  assert.equal(smsPartsOf("س".repeat(135)).parts, 3);
});

test("an emoji is two units, and a pair is never cut", () => {
  assert.deepEqual(smsPartsOf("😀".repeat(35)), { encoding: "ucs2", units: 70, parts: 1 });
  assert.deepEqual(smsPartsOf("😀".repeat(36)), { encoding: "ucs2", units: 72, parts: 2 });
  assert.deepEqual(smsPartsOf("س".repeat(66) + "😀" + "س".repeat(66)), {
    encoding: "ucs2",
    units: 134,
    parts: 3,
  });
});
