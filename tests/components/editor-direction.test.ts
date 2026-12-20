/**
 * First-strong direction detection, which is the half of RTL a container
 * cannot do.
 *
 * A `dir` on the editor settles the chrome. It does not settle a document with
 * a Persian paragraph followed by an English one, and that document is the
 * normal case in this panel — a release note quoting an error message, a
 * product description with a Latin model number. With one direction for the
 * whole editor, one of the two paragraphs always reads wrong: the full stop
 * jumps to the far end of the line and the reader reconstructs it.
 *
 * The rule is Unicode's own "first strong character wins", so the answer
 * agrees with what the browser would have done rather than being a second
 * opinion fighting it. What matters most here is the third group: a string
 * with nothing strongly directional in it must return `null` and inherit,
 * because "۱۲۳" in a Persian document is Persian and the container knows that.
 */
import test from "node:test";
import assert from "node:assert/strict";

import { detectDirection } from "../../src/components/ui/editor-direction.ts";

const RTL: Array<[string, string]> = [
  ["Persian", "سلام دنیا"],
  ["Persian after neutral punctuation", "«سلام»"],
  ["Persian after digits", "۱۲۳ تومان است"],
  ["Arabic", "مرحبا بالعالم"],
  ["Hebrew", "שלום עולם"],
  ["Persian with Latin later in the string", "خطای ۵۰۰ در سرویس gateway"],
];

for (const [name, text] of RTL) {
  test(`${name} reads right to left`, () => {
    assert.equal(detectDirection(text), "rtl");
  });
}

const LTR: Array<[string, string]> = [
  ["English", "Hello world"],
  ["English after punctuation", '"Hello"'],
  ["English with Persian later", "Error 500 in سرویس"],
  ["accented Latin", "Émile Çelik"],
  ["Cyrillic", "Привет мир"],
];

for (const [name, text] of LTR) {
  test(`${name} reads left to right`, () => {
    assert.equal(detectDirection(text), "ltr");
  });
}

/**
 * The case that must *not* guess. A block of digits, punctuation or nothing
 * inherits from its container, and a component that answered `ltr` here would
 * flip every numeric line in a Persian document.
 */
for (const [name, text] of [
  ["an empty string", ""],
  ["digits alone", "۱۲۳۴"],
  ["Latin digits alone", "1234"],
  ["punctuation alone", "— … ()"],
  ["a currency amount", "٪۱۲٫۵"],
] as Array<[string, string]>) {
  test(`${name} inherits rather than guessing`, () => {
    assert.equal(detectDirection(text), null);
  });
}
