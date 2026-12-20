/**
 * The canonical phone value, and the two moves between it and the pair of
 * controls that edit it.
 *
 * Stored as `+<code><national>` with nothing between — E.164-shaped. Not full
 * E.164 validation: length rules are per country and per carrier, they change,
 * and a base that carries that table carries a table that rots.
 *
 * A `.ts` module beside the component rather than logic inside it, for the
 * reason `masked-input-mask.ts` is: Node's type stripping cannot load `.tsx`,
 * so a rule inside the component is a rule no unit test can import — and this
 * is the one place the split-and-join lives, which is the point.
 * `PhoneField` used to own a private copy and nothing else could reach it
 * without inventing a `FieldMetadata`.
 */
import { toLatinDigits } from "@/lib/format";

/**
 * The dialling codes offered when the caller does not say.
 *
 * Deliberately short and overridable through `codes`. A full country list is
 * data a fork owns — which countries a product serves is a product decision,
 * and shipping 240 of them in the base is 240 rows of vocabulary the other
 * fork does not want.
 */
export const FALLBACK_DIALLING_CODES: readonly string[] = ["+98", "+1", "+44", "+49", "+971"];

/**
 * Only the digits, as Latin digits, whatever the keyboard sent.
 *
 * Persian digits are converted rather than refused because `fa` keyboards
 * produce them; separators, letters and a stray `+` are dropped because the
 * canonical value has no room for them.
 */
export function nationalDigits(input: string): string {
  return toLatinDigits(input).replace(/\D/g, "");
}

/**
 * A stored value back into its two controls.
 *
 * The longest declared code that prefixes the value wins, not the first: a
 * fork may legitimately offer `+1` beside a longer code that begins with it,
 * and first-match would split the longer one's numbers into the wrong column.
 * With the fallback list the two rules agree, so nothing stored changes shape.
 *
 * A value no declared code matches keeps its digits and falls back to the
 * first code — the honest reading of a record written under a different list.
 * The `+` alone is dropped: it belongs to the code, and the code is its own
 * control.
 */
export function phoneParts(
  stored: string,
  codes: readonly string[],
): { code: string; national: string } {
  let code = "";
  for (const candidate of codes) {
    if (stored.startsWith(candidate) && candidate.length > code.length) code = candidate;
  }
  if (!code) {
    return { code: codes[0] ?? "", national: stored.replace(/^\+/, "") };
  }
  return { code, national: stored.slice(code.length) };
}

/**
 * Dialling codes whose numbers keep a leading `0` in international form.
 *
 * Everywhere else a leading `0` is the **trunk prefix** — dialled inside the
 * country and dropped outside it, so `0912 345 6789` in Iran is `+98 912 345
 * 6789`. Checked for the five fallback codes rather than assumed: Iran, the
 * UK, Germany and the UAE all use a trunk `0`, and a North American number
 * never begins with one (its area code cannot).
 *
 * These are the exceptions a fork is most likely to add, and dropping the `0`
 * there would corrupt the number rather than tidy it: an Italian landline is
 * `+39 06 …` with the `0`, San Marino and the Vatican follow Italy's plan, and
 * Côte d'Ivoire's ten-digit numbers have begun with `0` since 2021. A short
 * list of *exceptions* rather than a table of every country's trunk prefix,
 * for the reason the module's header gives: a per-country table rots.
 */
export const KEEPS_LEADING_ZERO: readonly string[] = ["+39", "+378", "+379", "+225"];

/** E.164's ceiling: at most fifteen digits, country code included. */
const E164_MAX_DIGITS = 15;

/**
 * The national half as it should be stored under `code`, from however it was
 * typed or pasted.
 *
 * Three spellings of one number reach this field, and they must be one record:
 *
 * 1. **The selected code pasted in with it** — `+98 912…` or `0098 912…`. The
 *    `+` and the `00` are the international prefix, which the code control
 *    already says, so the code's digits after them are dropped too. A number
 *    under a *different* code (`+44…` while `+98` is selected) keeps its
 *    digits: this function cannot move the select, and dropping digits it
 *    does not understand would store a stranger's number without a trace.
 * 2. **The code's digits with no prefix** — `98 912…` — only when keeping them
 *    would exceed E.164's fifteen digits. Below that it is ambiguous, because
 *    a national number may begin with the code's own digits, and a guess
 *    that deletes two real digits is worse than keeping two extra ones.
 * 3. **The trunk prefix** — one leading `0`, dropped, except under a code in
 *    `KEEPS_LEADING_ZERO`.
 */
export function nationalNumber(code: string, input: string): string {
  const latin = toLatinDigits(input).trim();
  const codeDigits = code.replace(/^\+/, "");
  let digits = nationalDigits(latin);

  const international = /^\+/.test(latin) || digits.startsWith("00");
  if (international) {
    const afterPrefix = latin.startsWith("+") ? digits : digits.slice(2);
    digits = afterPrefix.startsWith(codeDigits)
      ? afterPrefix.slice(codeDigits.length)
      : afterPrefix;
  } else if (
    codeDigits &&
    digits.startsWith(codeDigits) &&
    codeDigits.length + digits.length > E164_MAX_DIGITS
  ) {
    digits = digits.slice(codeDigits.length);
  }

  if (digits.startsWith("0") && !KEEPS_LEADING_ZERO.includes(code)) {
    digits = digits.slice(1);
  }
  return digits;
}

/**
 * The two controls back into one canonical value.
 *
 * `+<code><national>`, where the national half has been through
 * `nationalNumber` — so `0912 345 6789`, `+98 912 345 6789` and
 * `0098 912 345 6789` under `+98`, in either digit set, all store
 * `+989123456789`. Until recently this said it did that and did not: the digits
 * were concatenated as typed, and the way every Iranian writes a mobile number
 * was stored as `+9809123456789`, which is not a phone number.
 *
 * No digits means no value: a country code alone is not a phone number, and
 * it is what an emptied field leaves behind.
 */
export function phoneValue(code: string, national: string): string {
  const digits = nationalNumber(code, national);
  return digits ? `${code}${digits}` : "";
}

/**
 * A dialling code, and what a fork knows about the numbers under it.
 *
 * The base knows neither, and says so: which lengths a country allows, and
 * how its numbers are written, is exactly the per-country table the header
 * above refuses to carry. A fork that serves Iran says `{ code: "+98",
 * pattern: "^9\\d{9}$", grouping: [3, 3, 4] }` and the base never learns
 * anything about Iran.
 */
export interface DiallingCode {
  code: string;
  /** A regular expression the national digits must match, as a string, so it survives JSON. */
  pattern?: string;
  /** How the national digits are drawn, in groups: `[3, 3, 4]` is `912 345 6789`. */
  grouping?: readonly number[];
}

/** A code as a caller may give it: the bare string, or with what a fork knows. */
export type DiallingCodeEntry = string | DiallingCode;

/**
 * The grouping when a fork gives none: three, three, four. It is how the
 * national numbers under all five fallback codes are most often written, and
 * it is a presentation only, so a number it suits badly is still stored
 * whole.
 */
export const DEFAULT_GROUPING: readonly number[] = [3, 3, 4];

/** What the grouping cannot place goes on the end, up to E.164's ceiling. */
const NATIONAL_MAX_DIGITS = 14;

/** Every entry as an object, and the fallback list when there are none. */
export function diallingCodes(entries?: readonly DiallingCodeEntry[]): DiallingCode[] {
  const list = entries?.length ? entries : FALLBACK_DIALLING_CODES;
  return list.map((entry) => (typeof entry === "string" ? { code: entry } : entry));
}

/**
 * The `MaskedInput` template for the national digits as they stand.
 *
 * **A trunk `0` is drawn with the first group**, because that is how a number
 * is written with one: `0912 345 6789`, not `091 234 5678 9`. It is still
 * dropped from what is stored; this only decides where the spaces go
 * while it is in the box.
 */
export function nationalMask(digits: string, entry: DiallingCode): string {
  const grouping = entry.grouping?.length ? entry.grouping : DEFAULT_GROUPING;
  const trunk = digits.startsWith("0") && !KEEPS_LEADING_ZERO.includes(entry.code);
  const placed = grouping.reduce((sum, size) => sum + size, 0);
  const groups = grouping.map((size) => "#".repeat(size));
  if (trunk) groups[0] = `#${groups[0]}`;
  // Room for every digit the value already holds, even past E.164's
  // ceiling: a record written by something that never went through this field
  // is shown whole, never cut short where nobody can see what went missing.
  const rest = Math.max(NATIONAL_MAX_DIGITS, digits.length - (trunk ? 1 : 0)) - placed;
  if (rest > 0) groups.push("#".repeat(rest));
  return groups.join(" ");
}

/** The placeholder for a code: its groups, without the overflow on the end. */
export function nationalPlaceholder(entry: DiallingCode): string {
  const grouping = entry.grouping?.length ? entry.grouping : DEFAULT_GROUPING;
  return grouping.map((size) => "0".repeat(size)).join(" ");
}

/** A regular expression from a server, compiled once and never trusted. */
const compiled = new Map<string, RegExp | null>();
function patternOf(source: string): RegExp | null {
  if (!compiled.has(source)) {
    try {
      compiled.set(source, new RegExp(source));
    } catch {
      // A pattern this engine cannot compile is the fork's bug. Failing every
      // number against it would block an operator from a form they cannot fix.
      compiled.set(source, null);
    }
  }
  return compiled.get(source) ?? null;
}

/**
 * Whether a stored value is a phone number under the code it carries, as a
 * translation key rather than a sentence. `null` for an empty value:
 * whether one is required is the form's question, not this one's.
 *
 * A code with a `pattern` is held to it. One without falls back to what E.164
 * says of every number — six to fifteen digits, code included — which is the
 * most the base can claim without a table.
 */
export function phoneIssue(
  value: string,
  entries?: readonly DiallingCodeEntry[],
): { key: string } | null {
  if (!value) return null;
  const codes = diallingCodes(entries);
  const { code, national } = phoneParts(
    value,
    codes.map((entry) => entry.code),
  );
  const pattern = codes.find((entry) => entry.code === code)?.pattern;
  const rule = pattern ? patternOf(pattern) : null;
  if (rule) return rule.test(national) ? null : { key: "invalid-phone" };
  return /^\d{6,15}$/.test(value.replace(/^\+/, "")) ? null : { key: "invalid-phone" };
}
