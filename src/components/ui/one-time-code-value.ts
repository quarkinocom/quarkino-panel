/**
 * What a one-time code accepts, and how a pasted message becomes one.
 *
 * Split out of `one-time-code-input.tsx` for the reason `masked-input-mask.ts`,
 * `number-input-value.ts` and `phone-input-value.ts` were: this is the half
 * that can be **silently** wrong. A field that quietly fills itself with the
 * wrong six digits looks perfect in a screenshot and is a support ticket, and
 * jsdom cannot be asked what a row of boxes ended up looking like — but it can
 * be asked what a string should have become.
 *
 * `input-otp` owns the other half, and only the other half: one real `<input>`
 * stretched over the group, and the `selectionchange` bookkeeping that makes
 * clicking the third box select the third character. It is deliberately not
 * asked to decide what a character *is* — its own `REGEXP_ONLY_DIGITS` is
 * `^\d+$`, and `\d` in JavaScript is ASCII, so a Persian operator typing
 * `۱۲۳۴۵۶` into it gets an empty field and no explanation. That is the finding
 * `masked-input-mask.ts` already carries one control over, and the answer is
 * the same one: every character goes through `toLatinDigits` before anything
 * looks at it.
 */
import { toLatinDigits } from "@/lib/format";

/**
 * What a code is made of.
 *
 * Two, not more. A code somebody reads off a screen and types into boxes is
 * either digits — which is what an SMS or an authenticator app sends — or the
 * upper-case alphanumeric a backup code is printed in. There is no third
 * alphabet worth a mode, and a free-form one would be an `Input`.
 */
export type OneTimeCodeMode = "digits" | "alphanumeric";

const DIGIT = /^[0-9]$/;
const ALPHANUMERIC = /^[0-9A-Z]$/;

/**
 * One character, as this mode would store it, or `null` when the mode refuses
 * it.
 *
 * Refusal is silent, on `MaskedInput`'s reasoning: the control exists so the
 * field cannot hold a shape it does not have, and an error per rejected
 * keystroke would fire on every space in a pasted message.
 *
 * **Alphanumeric is upper-cased**, the way `MaskedInput`'s hex slot is. A boxed
 * code is drawn one glyph per box and read off a screen or a card, where case
 * is not something anybody reliably reproduces — so the two are the same code
 * here, and the entry's `whenNotToUse` says plainly that a case-sensitive
 * secret is not this control.
 */
export function acceptCodeCharacter(character: string, mode: OneTimeCodeMode): string | null {
  const latin = toLatinDigits(character);
  if (mode === "digits") return DIGIT.test(latin) ? latin : null;
  const upper = latin.toUpperCase();
  return ALPHANUMERIC.test(upper) ? upper : null;
}

/**
 * A value cleaned through its mode and cut to length.
 *
 * What every keystroke and every programmatic `value` goes through, so a caller
 * handing over `"12 34"` gets what the operator would have got by typing it.
 * Greedy and positional — character by character, in order — because a code has
 * no structure for anything cleverer to read.
 */
export function normalizeCode(raw: string, mode: OneTimeCodeMode, length: number): string {
  const kept: string[] = [];
  for (const character of raw) {
    if (kept.length >= length) break;
    const accepted = acceptCodeCharacter(character, mode);
    if (accepted !== null) kept.push(accepted);
  }
  return kept.join("");
}

/**
 * A code out of whatever was on the clipboard.
 *
 * **Not the same function as `normalizeCode`, and the difference is a real
 * defect rather than a refinement.** What people paste is very often the whole
 * message rather than the code in it, and filtering *"You have 2 messages. Code
 * 123456"* down to its digits gives `2123456`, which truncates to `212345` — a
 * field that has filled itself with the wrong code and looks completely
 * normal doing it.
 *
 * So the message is split into maximal runs of characters this mode accepts,
 * and:
 *
 * 1. the **first run long enough to be the code** wins, cut to length — which
 *    is what picks `123456` out of the sentence above, and out of
 *    `<#> 123456 is your code`;
 * 2. and only when no run is long enough do the runs join up, which is what
 *    makes `123 456`, `123-456` and a code copied out of a table still work.
 *
 * The order matters and the fallback is second on purpose. Joining first would
 * re-introduce exactly the defect above; refusing to join at all would break
 * the grouped forms, which are how most services print a code.
 */
export function extractCode(pasted: string, mode: OneTimeCodeMode, length: number): string {
  const runs: string[] = [];
  let current = "";

  for (const character of pasted) {
    const accepted = acceptCodeCharacter(character, mode);
    if (accepted === null) {
      if (current !== "") runs.push(current);
      current = "";
      continue;
    }
    current += accepted;
  }
  if (current !== "") runs.push(current);

  const whole = runs.find((run) => run.length >= length);
  return (whole ?? runs.join("")).slice(0, length);
}

/**
 * The keyboard a phone should offer.
 *
 * Derived from the mode rather than written beside it, for the reason
 * `maskInputMode` is: the two can only ever disagree. `input-otp` defaults to
 * `numeric` whatever it was given, which is a keypad that cannot type half of
 * an alphanumeric code.
 */
export const codeInputMode = (mode: OneTimeCodeMode): "numeric" | "text" =>
  mode === "digits" ? "numeric" : "text";

/**
 * Whether the field holds a whole code.
 *
 * A function rather than `value.length === length` at the call site, because
 * `length` is measured in UTF-16 code units and every character this module
 * stores is one of them — which is true, and is true *because* of
 * `acceptCodeCharacter` above rather than by luck. Stating it once is what
 * keeps it true if the accepted set ever grows.
 */
export const isCodeComplete = (value: string, length: number): boolean =>
  value.length === length && length > 0;
