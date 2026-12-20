/**
 * Text as a person typed it, and text as a database holds it, made comparable.
 *
 * `i18n` is explicit that a search box which fails on the language it is
 * pointed at is not a search box, and Persian gives four ways to spell the
 * same word without either spelling being wrong:
 *
 * - **ی vs ي** — Persian yeh (U+06CC) and Arabic yeh (U+064A). Most keyboards
 *   send one and most imported data holds the other.
 * - **ک vs ك** — Persian keheh (U+06A9) and Arabic kaf (U+0643). Same story.
 * - **The ZWNJ** — `می‌رود` and `میرود` are the same word, and only one of
 *   them has U+200C in it. Which one a record holds depends on who typed it.
 * - **Diacritics** — a fatha or a shadda on a stored value that nobody types
 *   when searching for it.
 * - **Digits** — a Persian keyboard types `۱۴۰۵`, some keyboards `١٤٠٥`, and
 *   the record holds `1405`. Compatibility decomposition leaves both Eastern
 *   sets alone, so until then a search for a year, an amount or an order
 *   number typed on the keyboard the panel is written for found nothing.
 *
 * Typing `مي` and getting nothing back from a record spelled `می` is not read
 * as a spelling difference by the person doing it. It is read as a search box
 * that does not work.
 *
 * Latin gets the same treatment through `toLocaleLowerCase` and combining-mark
 * removal, so `Ünal` matches `unal`.
 *
 * **Not** for storage or display — only for comparison. The normalised form is
 * lossy, and writing it back would rewrite an operator's own spelling.
 */

import { toLatinDigits } from "../format.ts";

/** Arabic forms that a Persian keyboard does not produce, and their Persian pair. */
const LETTER_FOLD: Record<string, string> = {
  ي: "ی", // ي → ی
  ى: "ی", // ى → ی
  ك: "ک", // ك → ک
  ة: "ه", // ة → ه
  أ: "ا", // أ → ا
  إ: "ا", // إ → ا
  آ: "ا", // آ → ا
  ؤ: "و", // ؤ → و
};

/** Zero-width and directional marks: invisible, and never what a match turns on. */
const INVISIBLE = /[​-‏؜﻿]/g;

/** Arabic and Persian combining marks — harakat, shadda, sukun, superscript alef. */
const MARKS = /[ً-ْٰـ]/g;

/**
 * The comparable form of a string.
 *
 * Idempotent, so it is safe to normalise something already normalised — which
 * matters because the needle and the haystack go through it separately.
 */
export function normaliseForSearch(input: string): string {
  const folded = input
    // Compatibility decomposition first: it splits a letter from its
    // combining marks so the class below can remove them, and folds Arabic
    // presentation forms back to their base letters.
    .normalize("NFKD")
    .replace(MARKS, "")
    .replace(INVISIBLE, "")
    .replace(/[يىكةأإآؤ]/g, (ch) => LETTER_FOLD[ch] ?? ch)
    // Latin accents ride on the same decomposition.
    .replace(/[̀-ͯ]/g, "");

  // Both Eastern digit sets to Latin — the direction every stored number
  // already takes. `format.ts` owns the table, so there is one of it.
  return toLatinDigits(folded).toLocaleLowerCase().replace(/\s+/g, " ").trim();
}

/**
 * Does the haystack contain the needle, once both are comparable?
 *
 * A substring test rather than a fuzzy one. `operator-experience` wants a
 * palette an operator can *predict* — fuzzy matching wins demos and then puts
 * an unrelated row first because it happened to share three letters, and the
 * operator stops trusting the top result.
 */
export function matches(haystack: string, needle: string): boolean {
  if (!needle) return true;
  return normaliseForSearch(haystack).includes(normaliseForSearch(needle));
}

/**
 * How well an entry matches, for ordering. Higher is better, 0 is no match.
 *
 * Three tiers and nothing cleverer: an exact hit, then a prefix, then a
 * substring. The point is that typing the whole name of a thing puts that
 * thing first — which sounds obvious until a scorer ranks by term frequency
 * and does not.
 */
export function matchScore(haystack: string, needle: string): number {
  if (!needle) return 1;
  const hay = normaliseForSearch(haystack);
  const term = normaliseForSearch(needle);
  if (!term) return 1;
  if (hay === term) return 3;
  if (hay.startsWith(term)) return 2;
  return hay.includes(term) ? 1 : 0;
}

/**
 * The comparable form of one character, before whitespace is collapsed: the
 * same steps `normaliseForSearch` takes, applied to a single code point.
 */
function foldCharacter(character: string): string {
  const folded = character
    .normalize("NFKD")
    .replace(MARKS, "")
    .replace(INVISIBLE, "")
    .replace(/[يىكةأإآؤ]/g, (ch) => LETTER_FOLD[ch] ?? ch)
    .replace(/[̀-ͯ]/g, "");
  return toLatinDigits(folded).toLocaleLowerCase();
}

/**
 * `normaliseForSearch`, keeping for every character of the result the index
 * in `input` it came from. What lets a match found in the folded text
 * be marked in the text a person reads.
 */
export function foldWithOrigins(input: string): { folded: string; origin: number[] } {
  let folded = "";
  const origin: number[] = [];
  for (let index = 0; index < input.length;) {
    const character = String.fromCodePoint(input.codePointAt(index)!);
    const piece = /\s/.test(character)
      ? // Collapsed as `normaliseForSearch` collapses it: one space between
        // words, none at the start.
        folded === "" || folded.endsWith(" ")
        ? ""
        : " "
      : foldCharacter(character);
    for (const unit of piece) {
      folded += unit;
      origin.push(index);
    }
    index += character.length;
  }
  // And none at the end.
  if (folded.endsWith(" ")) {
    folded = folded.slice(0, -1);
    origin.pop();
  }
  return { folded, origin };
}

/**
 * Where `needle` matches in `haystack`, as `[start, end)` indices into the
 * **original** `haystack`, or null.
 *
 * The range is widened over anything that folded to nothing on either side of
 * its last letter — a diacritic, a ZWNJ inside the word — so a mark drawn
 * around it never cuts a letter away from its own harakat.
 */
export function matchRange(haystack: string, needle: string): [number, number] | null {
  const term = normaliseForSearch(needle);
  if (!term) return null;
  const { folded, origin } = foldWithOrigins(haystack);
  const at = folded.indexOf(term);
  if (at === -1) return null;
  const start = origin[at]!;
  const lastOrigin = origin[at + term.length - 1]!;
  let end = lastOrigin + String.fromCodePoint(haystack.codePointAt(lastOrigin)!).length;
  while (end < haystack.length) {
    const character = String.fromCodePoint(haystack.codePointAt(end)!);
    if (/\s/.test(character) || foldCharacter(character) !== "") break;
    end += character.length;
  }
  return [start, end];
}
