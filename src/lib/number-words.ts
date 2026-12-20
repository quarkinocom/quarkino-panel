/**
 * A number spelled out in words, in Persian or English.
 *
 * `Intl` has no spell-out, so this is the one piece of number formatting the
 * platform cannot do for us. Two readers need it. A person typing an amount
 * reads the words under the field, which is what catches a tenfold typo. And
 * an invoice's total is written in words by convention in Iran.
 *
 * It lives beside `format.ts` rather than inside it because it is a table of
 * words, not a policy over `Intl`. `format.ts` re-exports it, so a call site
 * still imports every formatter from one place.
 *
 * ## What counts as a number here
 *
 * `number` or `bigint`, up to one short of 10^24 in magnitude. A `number`
 * past `Number.MAX_SAFE_INTEGER` has already lost its low digits before it
 * arrives, and the words would spell the rounding faithfully. An exact large
 * amount is a `bigint`. A fraction is read to at most nine decimal places,
 * after trailing zeros are dropped. Anything else is a `RangeError` and not a
 * guess: a total in words that is quietly wrong is worse than none.
 *
 * ## Each language's own convention for a fraction
 *
 * - **Persian reads a fraction as a count of parts**: 12.5 is «دوازده و پنج
 *   دهم», 0.25 is «بیست و پنج صدم». The part is named for the number of
 *   decimal places (دهم، صدم، هزارم …). Reading the digits one by one after a
 *   «ممیز» is how a calculator is read aloud, not how an amount is written.
 * - **English reads the digits after the point one by one**: "twelve point
 *   five", "zero point two five". That is how a decimal is said.
 *
 * The integer part follows each language's usual rules. Persian joins every
 * group and every place with «و» and writes 1000 as «هزار», never «یک هزار».
 * English is written the American way: "one hundred twenty-three", with no
 * "and", and hyphens between the tens and units.
 */

export type NumberWordsLocale = "fa" | "en";

// Constructed rather than written as `0n`: the project compiles to ES2017,
// which has no BigInt literal syntax, though every supported runtime has BigInt.
const ZERO = BigInt(0);
const THOUSAND = BigInt(1000);
/** 10^24: the first number the scale words below cannot name. */
const LIMIT = BigInt(10) ** BigInt(24);
const MAX_FRACTION_DIGITS = 9;

// Persian ---------------------------------------------------------------

const FA_UNITS = ["صفر", "یک", "دو", "سه", "چهار", "پنج", "شش", "هفت", "هشت", "نه"];
const FA_TEENS = [
  "ده",
  "یازده",
  "دوازده",
  "سیزده",
  "چهارده",
  "پانزده",
  "شانزده",
  "هفده",
  "هجده",
  "نوزده",
];
const FA_TENS = ["", "", "بیست", "سی", "چهل", "پنجاه", "شصت", "هفتاد", "هشتاد", "نود"];
const FA_HUNDREDS = [
  "",
  "صد",
  "دویست",
  "سیصد",
  "چهارصد",
  "پانصد",
  "ششصد",
  "هفتصد",
  "هشتصد",
  "نهصد",
];
/**
 * The scale words, one per group of three digits. میلیارد is 10^9, as it is
 * in Iran, and the names above it are the short-scale ones that follow it.
 */
const FA_SCALES = [
  "",
  "هزار",
  "میلیون",
  "میلیارد",
  "تریلیون",
  "کوادریلیون",
  "کوینتیلیون",
  "سکستیلیون",
];
const FA_AND = " و ";
/** A zero-width non-joiner, named because it is invisible in source. */
const ZWNJ = String.fromCharCode(0x200c);

/** 1–999 in Persian, every place joined with «و». */
function faGroup(n: number): string {
  const parts: string[] = [];
  const hundreds = Math.floor(n / 100);
  const rest = n % 100;
  if (hundreds) parts.push(FA_HUNDREDS[hundreds]!);
  if (rest >= 10 && rest < 20) parts.push(FA_TEENS[rest - 10]!);
  else {
    if (rest >= 20) parts.push(FA_TENS[Math.floor(rest / 10)]!);
    if (rest % 10) parts.push(FA_UNITS[rest % 10]!);
  }
  return parts.join(FA_AND);
}

function faInteger(n: bigint): string {
  if (n === ZERO) return FA_UNITS[0]!;
  const parts: string[] = [];
  for (const [scale, group] of groups(n)) {
    if (!group) continue;
    // «هزار», not «یک هزار». The other scales keep their «یک»: «یک میلیون».
    const words = scale === 1 && group === 1 ? "" : faGroup(group);
    parts.push([words, FA_SCALES[scale]].filter(Boolean).join(" "));
  }
  return parts.join(FA_AND);
}

/**
 * The name of one part in 10^places: دهم, صدم, هزارم, ده‌هزارم …
 * Built from the power's own words, so the table cannot fall out of step with
 * the scale words above it.
 */
function faPart(places: number): string {
  const within = places % 3;
  const scale = Math.floor(places / 3);
  const prefix = within === 0 ? "" : within === 1 ? "ده" : "صد";
  const name =
    scale === 0 ? prefix : prefix ? `${prefix}${ZWNJ}${FA_SCALES[scale]}` : FA_SCALES[scale]!;
  return `${name}م`;
}

function faWords(sign: boolean, integer: bigint, fraction: string): string {
  const parts: string[] = [];
  if (integer || !fraction) parts.push(faInteger(integer));
  if (fraction) parts.push(`${faInteger(BigInt(fraction))} ${faPart(fraction.length)}`);
  const words = parts.join(FA_AND);
  return sign ? `منفی ${words}` : words;
}

// English ---------------------------------------------------------------

const EN_UNITS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
const EN_TEENS = [
  "ten",
  "eleven",
  "twelve",
  "thirteen",
  "fourteen",
  "fifteen",
  "sixteen",
  "seventeen",
  "eighteen",
  "nineteen",
];
const EN_TENS = [
  "",
  "",
  "twenty",
  "thirty",
  "forty",
  "fifty",
  "sixty",
  "seventy",
  "eighty",
  "ninety",
];
const EN_SCALES = [
  "",
  "thousand",
  "million",
  "billion",
  "trillion",
  "quadrillion",
  "quintillion",
  "sextillion",
];

function enGroup(n: number): string {
  const parts: string[] = [];
  const hundreds = Math.floor(n / 100);
  const rest = n % 100;
  if (hundreds) parts.push(`${EN_UNITS[hundreds]} hundred`);
  if (rest >= 10 && rest < 20) parts.push(EN_TEENS[rest - 10]!);
  else if (rest >= 20) {
    const tens = EN_TENS[Math.floor(rest / 10)]!;
    parts.push(rest % 10 ? `${tens}-${EN_UNITS[rest % 10]}` : tens);
  } else if (rest) parts.push(EN_UNITS[rest]!);
  return parts.join(" ");
}

function enInteger(n: bigint): string {
  if (n === ZERO) return EN_UNITS[0]!;
  const parts: string[] = [];
  for (const [scale, group] of groups(n)) {
    if (group) parts.push([enGroup(group), EN_SCALES[scale]].filter(Boolean).join(" "));
  }
  return parts.join(" ");
}

function enWords(sign: boolean, integer: bigint, fraction: string): string {
  let words = enInteger(integer);
  if (fraction) {
    words += ` point ${[...fraction].map((digit) => EN_UNITS[Number(digit)]).join(" ")}`;
  }
  return sign ? `minus ${words}` : words;
}

// Shared ----------------------------------------------------------------

/** The groups of three digits, most significant first, with their scale. */
function groups(n: bigint): [number, number][] {
  const out: [number, number][] = [];
  for (let scale = 0; n > ZERO; scale++, n /= THOUSAND) out.unshift([scale, Number(n % THOUSAND)]);
  return out;
}

/** Sign, integer part and fraction digits, exactly, or a `RangeError`. */
function split(value: number | bigint): [boolean, bigint, string] {
  if (typeof value === "bigint") {
    const sign = value < ZERO;
    return [sign, sign ? -value : value, ""];
  }
  if (!Number.isFinite(value)) throw new RangeError(`${value} has no words`);
  // Through `Intl` with no grouping, not `String()`: 1e21 and 1e-7 come back
  // in exponent notation from `String()`, and a fraction is read here to the
  // nine places a person can still say.
  const text = value.toLocaleString("en-US", {
    useGrouping: false,
    maximumFractionDigits: MAX_FRACTION_DIGITS,
  });
  const sign = text.startsWith("-");
  const [integer = "0", fraction = ""] = text.replace("-", "").split(".");
  const trimmed = fraction.replace(/0+$/, "");
  // -0, and a negative that rounds to zero, is zero: «منفی صفر» is not a number.
  const zero = /^0+$/.test(integer) && !trimmed;
  return [sign && !zero, BigInt(integer), trimmed];
}

function languageOf(locale: string): NumberWordsLocale {
  const language = locale.toLowerCase().split(/[-_]/)[0];
  if (language === "fa" || language === "en") return language;
  // A fork that adds a locale adds its words here. Falling back to English
  // would print the wrong language on an invoice with nothing to say so.
  throw new RangeError(`No number words for locale "${locale}"`);
}

/**
 * `value` spelled out in `locale`'s words.
 *
 * ```ts
 * formatNumberWords(1250000, { locale: "fa" }) // «یک میلیون و دویست و پنجاه هزار»
 * formatNumberWords(12.5, { locale: "en" })    // "twelve point five"
 * ```
 */
export function formatNumberWords(value: number | bigint, { locale }: { locale: string }): string {
  const language = languageOf(locale);
  const [sign, integer, fraction] = split(value);
  if (integer >= LIMIT) throw new RangeError(`${value} is past the largest scale word`);
  return language === "fa" ? faWords(sign, integer, fraction) : enWords(sign, integer, fraction);
}
