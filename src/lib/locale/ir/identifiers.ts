/**
 * Iranian identifiers, checked where they carry a check digit.
 *
 * Three of the five carry one, so a typo is caught for free: the national ID
 * (a weighted mod-11 digit), the Sheba (ISO 13616's mod 97) and the card number
 * (Luhn). The mobile number and the postal code have none, so they get a shape
 * check and nothing invented beyond it.
 *
 * ## Where this lives, and why
 *
 * These are properties of the Iranian market, not of either product. There is
 * no product word in them, and both forks serve Iran, so the base keeps them
 * rather than making each fork write its own. They sit in `src/lib/locale/ir/`
 * so they are together and a fork outside Iran can see what to remove.
 * `fork.manifest.json` records that. Neither backend spec declares such a
 * field today, which is why nothing in `src/lib/api/` refers to them.
 *
 * ## What every function accepts
 *
 * What a person types or pastes: Persian or Arabic-Indic digits, spaces,
 * hyphens, and for a Sheba the `IR` prefix or none. `normalize*` returns the
 * canonical Latin form that is **stored**, and the `is*` functions answer on
 * that form. What is drawn is the formatter's business, not this file's.
 */
import { toLatinDigits } from "../../format.ts";
import { CARD_BANKS, SHEBA_BANKS, type IranBank } from "./banks.ts";

/** Latin digits, with the separators a person types or pastes removed. */
function digitsOf(value: string): string {
  return toLatinDigits(value).replace(/[\s‌‎‏\-_.\/]/g, "");
}

// National ID --------------------------------------------------------------

/**
 * Ten digits, kept as a string: the leading zeros are part of the number.
 * Returns `null` for anything that is not ten digits once separators are gone.
 */
export function normalizeNationalId(value: string): string | null {
  const digits = digitsOf(value);
  return /^\d{10}$/.test(digits) ? digits : null;
}

/**
 * The check digit is the tenth. The first nine are weighted 10 down to 2 and
 * summed, and `r` is that sum mod 11. The check is `r` when `r < 2` and
 * `11 − r` otherwise. A number made of one repeated digit passes that
 * arithmetic for some digits and is never issued, so it is refused.
 */
export function isNationalId(value: string): boolean {
  const id = normalizeNationalId(value);
  if (!id || /^(\d)\1{9}$/.test(id)) return false;
  let sum = 0;
  for (let i = 0; i < 9; i++) sum += Number(id[i]) * (10 - i);
  const r = sum % 11;
  const check = Number(id[9]);
  return r < 2 ? check === r : check === 11 - r;
}

// Sheba -------------------------------------------------------------------

/** `IR` and 24 digits, upper case and unspaced, with or without the `IR` typed. */
export function normalizeSheba(value: string): string | null {
  const cleaned = digitsOf(value).toUpperCase();
  const digits = cleaned.startsWith("IR") ? cleaned.slice(2) : cleaned;
  return /^\d{24}$/.test(digits) ? `IR${digits}` : null;
}

/**
 * ISO 13616: the first four characters move to the end, each letter becomes
 * two digits (A = 10 … Z = 35, so `IR` is 1827), and the number mod 97 must be
 * 1. The number is 30 digits long, past any exact `number`, so it is reduced a
 * piece at a time rather than parsed whole.
 */
export function isSheba(value: string): boolean {
  const sheba = normalizeSheba(value);
  if (!sheba) return false;
  const rearranged = `${sheba.slice(4)}1827${sheba.slice(2, 4)}`;
  let remainder = 0;
  for (let i = 0; i < rearranged.length; i += 7) {
    remainder = Number(`${remainder}${rearranged.slice(i, i + 7)}`) % 97;
  }
  return remainder === 1;
}

/** The bank a valid Sheba names, as a label key, or `null`. */
export function shebaBank(value: string): IranBank | null {
  const sheba = normalizeSheba(value);
  if (!sheba || !isSheba(sheba)) return null;
  return SHEBA_BANKS[sheba.slice(4, 7)] ?? null;
}

// Card number -------------------------------------------------------------

/** Sixteen digits. */
export function normalizeCardNumber(value: string): string | null {
  const digits = digitsOf(value);
  return /^\d{16}$/.test(digits) ? digits : null;
}

/** Luhn: every second digit from the right doubled, digits summed, mod 10 is 0. */
export function isCardNumber(value: string): boolean {
  const card = normalizeCardNumber(value);
  if (!card) return false;
  let sum = 0;
  for (let i = 0; i < 16; i++) {
    let digit = Number(card[15 - i]);
    if (i % 2 === 1) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
  }
  return sum % 10 === 0;
}

/** The bank a valid card's first six digits name, as a label key, or `null`. */
export function cardBank(value: string): IranBank | null {
  const card = normalizeCardNumber(value);
  if (!card || !isCardNumber(card)) return null;
  return CARD_BANKS[card.slice(0, 6)] ?? null;
}

// Mobile and postal code --------------------------------------------------

/**
 * A mobile number as the ten digits after the country code, starting with 9.
 * `+98`, `0098`, `98` and the domestic `0` are all accepted in front of it.
 */
export function normalizeIranMobile(value: string): string | null {
  const digits = digitsOf(value).replace(/^\+/, "");
  const national = digits.replace(/^(?:0098|98(?=\d{10}$)|0(?=\d{10}$))/, "");
  return /^9\d{9}$/.test(national) ? national : null;
}

export function isIranMobile(value: string): boolean {
  return normalizeIranMobile(value) !== null;
}

/** Ten digits. The post office has published no structure beyond that to check. */
export function normalizePostalCode(value: string): string | null {
  const digits = digitsOf(value);
  return /^\d{10}$/.test(digits) ? digits : null;
}

export function isPostalCode(value: string): boolean {
  return normalizePostalCode(value) !== null;
}

/**
 * A card number as it may be shown to somebody who is not typing it: the first
 * six digits, which name the bank, and the last four, which the holder
 * recognises, with the eight between them hidden. That is the most PCI DSS
 * lets a screen display. Grouped in fours, in Latin digits, as the card
 * prints it. Anything that is not sixteen digits comes back as `null`, not as
 * a guess at which digits to hide.
 */
export function maskCardNumber(value: string, hidden = "•"): string | null {
  const card = normalizeCardNumber(value);
  if (!card) return null;
  const shown = `${card.slice(0, 6)}${hidden.repeat(6)}${card.slice(12)}`;
  return shown.replace(/(.{4})(?=.)/gu, "$1 ");
}
