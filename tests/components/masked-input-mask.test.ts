/**
 * `MaskedInput`'s template arithmetic.
 *
 * `.test.ts`, so no DOM: none of this needs one, and the caret rules in
 * particular are exactly the half a rendered component cannot be asked about.
 * The cases that matter are the four defects the source blocks shipped —
 * the caret leaving for the end of the field, a Persian digit vanishing, a
 * Backspace over a separator doing nothing, and a capacity written twice.
 */
import assert from "node:assert/strict";
import test from "node:test";

import {
  applyMaskEdit,
  deletionOf,
  formatMask,
  isMaskSlot,
  maskCapacity,
  maskInputMode,
  maskPlaceholder,
  maskValue,
} from "@/components/ui/masked-input-mask";

const GROUPED = "#### #### #### ####";
const HEX = "XX:XX:XX:XX:XX:XX";

/** Typing one character at the end, the way an operator fills an empty field. */
function type(mask: string, raw: string, character: string) {
  const { display } = formatMask(raw, mask);
  return applyMaskEdit({
    mask,
    input: display + character,
    caret: display.length + 1,
    previousRaw: raw,
    deleting: null,
  });
}

test("a template's slots are its capacity, and everything else is a literal", () => {
  assert.equal(maskCapacity(GROUPED), 16);
  assert.equal(maskCapacity(HEX), 12);
  assert.equal(maskCapacity(""), 0);
  assert.ok(isMaskSlot("#") && isMaskSlot("X") && isMaskSlot("A") && isMaskSlot("*"));
  assert.ok(!isMaskSlot(":") && !isMaskSlot(" ") && !isMaskSlot("0"));
});

test("separators appear as the value reaches them, and never before", () => {
  assert.equal(formatMask("", GROUPED).display, "");
  assert.equal(formatMask("1234", GROUPED).display, "1234");
  // The separator arrives with the character that needs it — a trailing one
  // would travel with the value when somebody copies the field.
  assert.equal(formatMask("12345", GROUPED).display, "1234 5");
  assert.equal(formatMask("1234567890123456", GROUPED).display, "1234 5678 9012 3456");
  // Past capacity the template simply stops. There is no second length rule to
  // disagree with it.
  assert.equal(formatMask("123456789012345678", GROUPED).display, "1234 5678 9012 3456");
});

test("a slot refuses what it is not, silently", () => {
  // A letter into a digit template is dropped, not stored and not drawn.
  assert.equal(maskValue("12ab34", GROUPED), "1234");
  // Hex takes a–f and upper-cases it; it does not take g.
  assert.equal(maskValue("00ff1bg4", HEX), "00FF1B4");
  // And an already-drawn value round-trips, which is what makes pasting work:
  // the separators are offered to a slot, refused, and ignored.
  assert.equal(maskValue("00:1B:44:11:3A:B7", HEX), "001B44113AB7");
  assert.equal(maskValue("1234 5678 9012 3456", GROUPED), "1234567890123456");
});

test("Persian and Arabic-Indic digits round-trip as Latin", () => {
  // The defect in both source blocks: `\D` matches a Persian digit, so a
  // Persian operator typing ۱۲۳۴ got an empty field and no explanation.
  assert.equal(maskValue("۱۲۳۴۵۶۷۸", GROUPED), "12345678");
  assert.equal(maskValue("٠١٢٣٤٥٦٧", GROUPED), "01234567");
  assert.equal(formatMask(maskValue("۱۲۳۴۵۶۷۸", GROUPED), GROUPED).display, "1234 5678");
  // They reach a hex slot too, and what they mean there is a number.
  assert.equal(maskValue("۰۰۱b", HEX), "001B");
  // Persian letters are letters, so a letter slot keeps them as typed.
  assert.equal(maskValue("سلام", "AAAA"), "سلام");
  assert.equal(maskValue("۱۲", "AA"), "");
});

test("`*` takes either, and a letter slot takes no digit", () => {
  assert.equal(maskValue("a1-b2", "**-**"), "a1b2");
  assert.equal(maskValue("a1b2", "AAAA"), "ab");
});

test("the keyboard and the placeholder are read off the template, not written beside it", () => {
  assert.equal(maskInputMode(GROUPED), "numeric");
  // Hex is not numeric: a keypad cannot type B.
  assert.equal(maskInputMode(HEX), "text");
  assert.equal(maskInputMode("AAA-###"), "text");
  assert.equal(maskInputMode("---"), "text");

  assert.equal(maskPlaceholder(GROUPED), "0000 0000 0000 0000");
  assert.equal(maskPlaceholder(HEX), "00:00:00:00:00:00");
  assert.equal(maskPlaceholder("AA-##"), "AA-00");
});

test("typing at the end leaves the caret at the end, separator and all", () => {
  const four = type(GROUPED, "123", "4");
  assert.deepEqual(four, { raw: "1234", display: "1234", caret: 4 });

  // The fifth character brings the separator with it, and the caret goes past
  // both — not between them.
  const five = type(GROUPED, "1234", "5");
  assert.deepEqual(five, { raw: "12345", display: "1234 5", caret: 6 });
});

test("typing in the middle keeps the caret where the operator put it", () => {
  // The defect the whole module exists for: assigning a reformatted value to a
  // controlled input resets the selection to the end of the field, so with
  // format-on-change nobody can edit anything but the tail.
  const result = applyMaskEdit({
    mask: GROUPED,
    // "1234 5678" with a 9 typed after the second character.
    input: "12934 5678",
    caret: 3,
    previousRaw: "12345678",
    deleting: null,
  });
  assert.equal(result.raw, "129345678");
  assert.equal(result.display, "1293 4567 8");
  // Three stored characters precede the caret, and three still do afterwards.
  assert.equal(result.caret, 3);
});

test("a refused keystroke moves nothing", () => {
  const result = applyMaskEdit({
    mask: GROUPED,
    input: "12a34",
    caret: 3,
    previousRaw: "1234",
    deleting: null,
  });
  assert.deepEqual(result, { raw: "1234", display: "1234", caret: 2 });
});

test("Backspace over a separator takes the character in front of it", () => {
  // Otherwise the formatter puts the separator straight back, the field looks
  // frozen, and the operator presses Backspace three more times and loses
  // three characters at once.
  const result = applyMaskEdit({
    mask: GROUPED,
    input: "12345678",
    caret: 4,
    previousRaw: "12345678",
    deleting: "backward",
  });
  assert.deepEqual(result, { raw: "1235678", display: "1235 678", caret: 3 });
});

test("Delete over a separator takes the character behind it instead", () => {
  // Same string, same caret, opposite gesture — which is why the direction has
  // to come off `inputType` rather than be inferred afterwards.
  const result = applyMaskEdit({
    mask: GROUPED,
    input: "12345678",
    caret: 4,
    previousRaw: "12345678",
    deleting: "forward",
  });
  assert.deepEqual(result, { raw: "1234678", display: "1234 678", caret: 5 });
});

test("an ordinary Backspace is left alone", () => {
  const result = applyMaskEdit({
    mask: GROUPED,
    input: "1234 567",
    caret: 8,
    previousRaw: "12345678",
    deleting: "backward",
  });
  assert.deepEqual(result, { raw: "1234567", display: "1234 567", caret: 8 });
});

test("clearing the whole field clears the value", () => {
  const result = applyMaskEdit({
    mask: GROUPED,
    input: "",
    caret: 0,
    previousRaw: "12345678",
    deleting: "backward",
  });
  assert.deepEqual(result, { raw: "", display: "", caret: 0 });
});

test("Backspace at the very start of the field removes nothing", () => {
  const result = applyMaskEdit({
    mask: GROUPED,
    input: "1234",
    caret: 0,
    previousRaw: "1234",
    deleting: "backward",
  });
  assert.deepEqual(result, { raw: "1234", display: "1234", caret: 0 });
});

test("Delete at the very end of the field removes nothing", () => {
  const result = applyMaskEdit({
    mask: GROUPED,
    input: "1234",
    caret: 4,
    previousRaw: "1234",
    deleting: "forward",
  });
  assert.deepEqual(result, { raw: "1234", display: "1234", caret: 4 });
});

test("pasting an already-drawn value over an empty field stores what it drew", () => {
  const result = applyMaskEdit({
    mask: HEX,
    input: "00:1b:44:11:3a:b7",
    caret: 17,
    previousRaw: "",
    deleting: null,
  });
  assert.equal(result.raw, "001B44113AB7");
  assert.equal(result.display, "00:1B:44:11:3A:B7");
  assert.equal(result.caret, 17);
});

test("which way a deletion ran is read off the event, and guessed only when it cannot be", () => {
  assert.equal(deletionOf("deleteContentBackward", true), "backward");
  assert.equal(deletionOf("deleteWordBackward", true), "backward");
  assert.equal(deletionOf("deleteContentForward", true), "forward");
  assert.equal(deletionOf("insertText", false), null);
  // An `inputType` that says the edit inserted outranks a shorter string: a
  // replaced selection is shorter and is not a deletion.
  assert.equal(deletionOf("insertFromPaste", true), null);
  // And with nothing to read, only *that* something was removed is knowable.
  assert.equal(deletionOf(undefined, true), "backward");
  assert.equal(deletionOf("", false), null);
});

test("a letter outside the BMP still leaves the caret a number", () => {
  // `𝐀` is two UTF-16 units and one letter. The caret table has one entry per
  // slot, so reading it at the unit count ran past its end and returned
  // `undefined` — and `setSelectionRange(undefined)` puts the caret at the
  // start of the box. The surrogate handling underneath is its own issue.
  const result = type("A", "", "𝐀");
  assert.equal(typeof result.caret, "number");
  assert.ok(result.caret <= result.display.length);
});

/* ---- A slot is one character as a person sees it ------------------ */

const MATH_A = "𝐀"; // U+1D400: one letter, two UTF-16 units

test("a letter outside the BMP is drawn whole and fills one slot", () => {
  const one = type("A", "", MATH_A);
  assert.equal(one.display, MATH_A, "mask `A` drew half a surrogate pair");
  assert.equal(one.raw, MATH_A);
  // The caret sits after the letter, in the box's own units.
  assert.equal(one.caret, MATH_A.length);

  const two = type("AA", "", MATH_A);
  assert.equal(two.raw, MATH_A, "one letter spent both slots");
  assert.equal(two.caret, 2);
  // And the second slot is still there for the next letter.
  const next = type("AA", two.raw, "b");
  assert.equal(next.display, `${MATH_A}b`);
  assert.equal(next.caret, 3);
});

test("a letter keeps its combining marks", () => {
  // `é` as `e` + U+0301, and a Persian `بَ` (beh + fatha): the mark is `\p{M}`,
  // and a code-point walk refused it and dropped it without a word.
  assert.equal(type("A", "", "é").raw, "é");
  assert.equal(type("AA", "", "بَت").raw, "بَت");
});

test("Backspace after a letter outside the BMP removes all of it", () => {
  const { display } = formatMask(`b${MATH_A}`, "A-A");
  // Backspace over the separator before the second letter would be the
  // separator case; here the caret is after the letter and it goes whole.
  const result = applyMaskEdit({
    mask: "AA",
    input: `b${MATH_A}`.slice(0, -1),
    caret: 2,
    previousRaw: `b${MATH_A}`,
    deleting: "backward",
  });
  assert.equal(display, `b-${MATH_A}`);
  assert.equal(result.raw, "b", "a lone surrogate survived the deletion");
  assert.equal(result.display, "b");
});

test("typing before a letter outside the BMP keeps the caret between them", () => {
  const result = applyMaskEdit({
    mask: "AAA",
    input: `x${MATH_A}b`,
    caret: 1,
    previousRaw: `${MATH_A}b`,
    deleting: null,
  });
  assert.equal(result.display, `x${MATH_A}b`);
  assert.equal(result.caret, 1);
});
