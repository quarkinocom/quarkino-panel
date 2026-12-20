/**
 * The arithmetic behind `MaskedInput`: what a template accepts, what it draws,
 * and where the caret goes afterwards.
 *
 * Split out for the reason `status-readout-side` and `progress-value` were —
 * jsdom lays nothing out and a component is not a shape a test can interrogate,
 * but every one of these is a pure function of a string and a number. It is
 * also the half that is *silently* wrong: a mask that puts the caret at the end
 * of the field after every keystroke looks perfectly correct in a screenshot,
 * and is unusable the moment somebody edits the middle of a value.
 *
 * ## The template
 *
 * A mask is an ordinary string. Four characters are **slots**; everything else
 * is a literal that the component draws and the stored value never contains.
 *
 * | | |
 * |---|---|
 * | `#` | one digit |
 * | `X` | one hexadecimal digit, stored and drawn upper-case |
 * | `A` | one letter, in any script |
 * | `*` | one letter or one digit |
 *
 * So `#### #### #### ####` is sixteen digits in groups of four, and
 * `XX:XX:XX:XX:XX:XX` is six colon-separated pairs of hex.
 *
 * ## Persian digits round-trip
 *
 * Every character is normalised through `toLatinDigits` **before** it is
 * offered to a slot, because `\D` — which both source blocks used — matches a
 * Persian digit. A Persian operator typing ۱۲۳۴ into the pasted version got an
 * empty field and no explanation, which is the finding `format.ts` already
 * records against `<input type="number">` one control over. The digits are
 * class EN, they mean what they say, and what is stored is Latin: typed ۱۲۳۴,
 * drawn `1234`, stored `1234`.
 *
 * ## A slot is one character as a person sees it
 *
 * Not a UTF-16 unit and not a code point: a **grapheme cluster**, found by
 * asking `Intl.Segmenter` rather than by carrying a table, the way
 * `calendar.ts` asks `Intl` about leap years. The unit mattered three ways,
 * all measured before this was written:
 *
 * - by UTF-16 unit, `𝐀` (U+1D400) was two slots — mask `A` drew a lone high
 *   surrogate, and mask `AA` spent both slots on one letter and dropped the
 *   next one;
 * - by code point, a letter with a combining mark is two, and the mark is
 *   `\p{M}` rather than `\p{L}` — so `é` typed as `e` + U+0301 lost its
 *   accent, and a Persian `بَ` lost its fatha, silently;
 * - and the positions the caret is compared against were code points while
 *   the caret is measured in UTF-16 units.
 *
 * So a letter slot takes a letter **with** its marks, and every position this
 * module hands back is a UTF-16 offset, because that is what the box's
 * selection speaks. Nothing changes for text in the Basic Multilingual Plane
 * without marks, which is every digit and nearly every letter typed here.
 */
import { toLatinDigits } from "@/lib/format";

/** The four template characters that stand for something a person types. */
export const MASK_SLOTS = ["#", "X", "A", "*"] as const;

export type MaskSlot = (typeof MASK_SLOTS)[number];

const SLOTS = new Set<string>(MASK_SLOTS);

export const isMaskSlot = (character: string): character is MaskSlot => SLOTS.has(character);

/** A letter and whatever combining marks ride on it: one cluster, one slot. */
const LETTER = /^\p{L}\p{M}*$/u;
const DIGIT = /^[0-9]$/;
const HEX = /^[0-9a-f]$/i;

/**
 * What a slot makes of one character, or `null` when it refuses it.
 *
 * Refusal is silent by design: a mask exists so that the field cannot hold a
 * shape it does not have, and an error message per rejected keystroke would
 * fire on every stray space in a pasted value.
 */
function accept(slot: MaskSlot, character: string): string | null {
  const latin = toLatinDigits(character);
  switch (slot) {
    case "#":
      return DIGIT.test(latin) ? latin : null;
    case "X":
      return HEX.test(latin) ? latin.toUpperCase() : null;
    case "A":
      return LETTER.test(character) ? character : null;
    case "*":
      if (DIGIT.test(latin)) return latin;
      return LETTER.test(character) ? character : null;
  }
}

const SEGMENTER = new Intl.Segmenter(undefined, { granularity: "grapheme" });

/** A string as the characters a person sees, each with its UTF-16 offset. */
function clusters(text: string): { segment: string; index: number }[] {
  return Array.from(SEGMENTER.segment(text), ({ segment, index }) => ({ segment, index }));
}

/** The slots of a template, in order. */
const slotsOf = (mask: string): MaskSlot[] => [...mask].filter(isMaskSlot);

/** How many characters the stored value can hold. */
export const maskCapacity = (mask: string): number => slotsOf(mask).length;

/**
 * The keyboard a phone should offer.
 *
 * Derived rather than written beside the mask, because the two can only ever
 * disagree. `numeric` **only** when every slot is a digit: a hex or letter mask
 * behind a numeric keypad is a keyboard that cannot type half of its own
 * template, and the MAC block — the one that needed this most — set nothing at
 * all while the card block set `numeric`.
 */
export const maskInputMode = (mask: string): "numeric" | "text" => {
  const slots = slotsOf(mask);
  return slots.length > 0 && slots.every((slot) => slot === "#") ? "numeric" : "text";
};

/**
 * The template as something to put in the box while it is empty.
 *
 * Derived for the same reason: a hand-written placeholder can disagree with the
 * template beside it, and this one cannot. Digit and hex slots draw a zero,
 * letter slots draw a Latin `A` — glyphs standing for a shape, the way `Kbd`
 * draws the legend on a physical key, not words anybody reads.
 */
export const maskPlaceholder = (mask: string): string =>
  [...mask]
    .map((character) => (isMaskSlot(character) ? (character === "A" ? "A" : "0") : character))
    .join("");

/** A stored value, drawn through a template. */
export interface MaskedDisplay {
  /** What goes in the box. */
  display: string;
  /** Where in `display` each character of the stored value landed. */
  slotAt: number[];
}

/**
 * Draw a stored value through a template.
 *
 * **Trailing literals are not drawn.** With four digits in
 * `#### #### #### ####` the field reads `1234`, not `1234 ` — a separator
 * standing in front of nothing is a character the operator did not type, it
 * travels with the value when somebody selects and copies the field, and it
 * makes the caret's resting place a matter of opinion. The separator appears
 * the moment the fifth character does.
 */
export function formatMask(raw: string, mask: string): MaskedDisplay {
  const characters = clusters(raw);
  const slotAt: number[] = [];
  let display = "";
  let taken = 0;

  for (const character of mask) {
    if (taken >= characters.length) break;
    if (isMaskSlot(character)) {
      // A UTF-16 offset, because it is what `setSelectionRange` is given.
      slotAt.push(display.length);
      display += characters[taken]!.segment;
      taken += 1;
    } else {
      display += character;
    }
  }

  return { display, slotAt };
}

/**
 * Read a stored value out of whatever is in the box.
 *
 * Greedy, slot by slot: each character is offered to the next unfilled slot and
 * dropped if that slot refuses it, which is what makes a **paste of an already
 * formatted value** round-trip — the separators are offered to a digit slot,
 * refused, and ignored.
 */
function extract(mask: string, source: string): { raw: string; from: number[] } {
  const slots = slotsOf(mask);
  const raw: string[] = [];
  const from: number[] = [];

  for (const { segment, index } of clusters(source)) {
    const slot = slots[raw.length];
    // Every slot filled: the rest of the input has nowhere to go.
    if (slot === undefined) break;
    const filled = accept(slot, segment);
    if (filled === null) continue;
    raw.push(filled);
    // Where the character starts, in UTF-16 units — the caret's unit.
    from.push(index);
  }

  return { raw: raw.join(""), from };
}

/**
 * A stored value, cleaned through its own template.
 *
 * What a `value` prop goes through before it is drawn, so a caller handing over
 * lower-case hex or a value with the separators still in it gets the same
 * result the operator would have got by typing it.
 */
export const maskValue = (raw: string, mask: string): string => extract(mask, raw).raw;

/** Which way a deletion ran, when the edit was one. */
export type MaskDeletion = "backward" | "forward";

export interface MaskEdit {
  mask: string;
  /** What is in the box now, straight off the event. */
  input: string;
  /** Where the caret is in `input`. */
  caret: number;
  /** The stored value before this edit. */
  previousRaw: string;
  /** Which way the deletion ran, or `null` when the edit inserted. */
  deleting: MaskDeletion | null;
}

export interface MaskEditResult {
  /** What to store. Never contains a literal from the template. */
  raw: string;
  /** What to put in the box. */
  display: string;
  /** Where to put the caret in `display`. */
  caret: number;
}

/**
 * One edit, resolved into a stored value, a drawn value and a caret.
 *
 * Two things happen here that no naive mask does, and both are defects rather
 * than polish — each is reachable in ten seconds in the version this was
 * ported from.
 *
 * **The caret is recomputed.** Assigning a controlled `value` that differs from
 * what the browser put in the box resets the selection to the end, so with
 * format-on-change the caret leaves for the end of the field after every
 * keystroke and the middle of a value cannot be edited at all. The position is
 * therefore counted in **stored characters** — how many of them precede the
 * caret survives reformatting, where a character offset does not — and mapped
 * back through `slotAt`.
 *
 * **A deletion that removed only literals takes a stored character with it.**
 * Backspace at the head of a group deletes the separator, the formatter puts it
 * straight back, and the field looks frozen; the operator presses it three more
 * times and loses three characters at once. So when a deletion leaves the
 * stored value untouched, the character the separator was standing next to goes
 * instead — the one behind the caret for a Backspace, the one in front of it
 * for a Delete. Which way it ran comes from `inputType`, because the two are
 * indistinguishable afterwards: both leave the same string with the caret in
 * the same place.
 */
export function applyMaskEdit({
  mask,
  input,
  caret,
  previousRaw,
  deleting,
}: MaskEdit): MaskEditResult {
  const { raw: extracted, from } = extract(mask, input);

  let raw = extracted;
  let before = from.filter((index) => index < caret).length;

  if (deleting !== null && raw === previousRaw) {
    // Removed a whole character at a time: slicing units here would cut a
    // surrogate pair or a letter's mark in half.
    const characters = clusters(raw).map(({ segment }) => segment);
    if (deleting === "backward" && before > 0) {
      characters.splice(before - 1, 1);
      before -= 1;
    } else if (deleting === "forward" && before < characters.length) {
      characters.splice(before, 1);
    }
    raw = characters.join("");
  }

  const { display, slotAt } = formatMask(raw, mask);
  // A caret past the last drawn character rests at the end of the box.
  return { raw, display, caret: slotAt[before] ?? display.length };
}

/**
 * Which way a deletion ran, read off the event that caused it.
 *
 * `inputType` is the only thing that can tell a Backspace from a Delete once
 * the edit has happened, and it is absent on a synthetic event and on the
 * `input` events some IMEs produce — so the fallback is a length comparison,
 * which can only conclude *that* something was removed and assumes backward.
 * That is the right way round: Backspace is the common gesture, and being wrong
 * about a Delete costs one character in the wrong direction rather than a field
 * that appears frozen.
 */
export function deletionOf(inputType: string | undefined, shrank: boolean): MaskDeletion | null {
  if (typeof inputType === "string" && inputType !== "") {
    if (!inputType.startsWith("delete")) return null;
    return inputType.includes("Forward") ? "forward" : "backward";
  }
  return shrank ? "backward" : null;
}
