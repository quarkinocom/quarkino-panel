/**
 * What a password does and does not satisfy, and how that reads as one word.
 *
 * Split out of `password-input.tsx` for the reason `number-input-value.ts`,
 * `phone-input-value.ts` and `progress-value.ts` were: it is the half that can
 * be *silently* wrong. Every one of the source treatment's four tests looks
 * right in English and is wrong somewhere else, and a screenshot cannot show
 * it.
 *
 * ## The policy is the caller's, and the enforcement is the server's
 *
 * The base does not decide how long a password must be or what has to be in
 * it — that is a product's rule, the same way which dialling codes exist is
 * `PhoneInput`'s caller's business. A `PasswordInput` handed no rules draws no
 * readout at all, which is the shape `Editor.onUploadImage` already uses:
 * absent rather than broken.
 *
 * And this is a **courtesy, never a gate**. It tells somebody what is still
 * missing while they type; whether the password is acceptable is decided where
 * it is stored. A panel that treats a green checklist as permission has moved
 * an access decision into a browser, which `security-review` forbids for the
 * same reason client RBAC is UX.
 *
 * ## What the source's four tests get wrong
 *
 * | the source | here | why |
 * |---|---|---|
 * | `password.length >= 8` | `[...value].length` | `"👍".length` is **2**. Four emoji satisfy an eight-character rule |
 * | `/\d/` | `/\p{Nd}/u` | `\d` is ASCII-only, so `۱۲۳` — what a Persian keyboard actually sends — is not digits |
 * | `/[A-Z]/`, `/[a-z]/` | `/\p{Lu}/u`, `/\p{Ll}/u` | Latin-only, so an accented capital is not a capital |
 * | `/[!@#$%^&*]/` | `/[\p{P}\p{S}]/u` | eight characters is not the set of symbols. `-`, `_` and `.` were not symbols |
 *
 * **A caseless script cannot satisfy `uppercase` or `lowercase`.** Persian,
 * Arabic and the CJK scripts have no case at all, so a policy carrying either
 * rule refuses a passphrase written in the operator's own language, and no
 * amount of typing will tick the box. That is a real consequence of a real
 * policy rather than a defect here, and it is written into the component's
 * `whenNotToUse` so a fork chooses it on purpose.
 */

/** One thing a password has to have. */
export type PasswordRule =
  /** At least this many characters, counted as the reader counts them. */
  | { kind: "length"; length: number }
  | { kind: "digit" }
  | { kind: "lowercase" }
  | { kind: "uppercase" }
  | { kind: "symbol" };

/**
 * How the whole reads, in one word.
 *
 * `complete` rather than "very strong", and the difference is not wording.
 * Every rule met means every rule the *caller declared* is met; it says
 * nothing about entropy, and a password of `Aa1!Aa1!` satisfies all four of
 * the source's tests. Calling that "Very Strong" is the readout making a claim
 * it has not measured.
 */
export type PasswordBand = "none" | "weak" | "fair" | "strong" | "complete";

export interface PasswordRuleResult {
  rule: PasswordRule;
  met: boolean;
}

export interface PasswordAssessment {
  results: PasswordRuleResult[];
  /** How many rules are satisfied. */
  met: number;
  total: number;
  band: PasswordBand;
}

const TESTS: Record<Exclude<PasswordRule["kind"], "length">, RegExp> = {
  digit: /\p{Nd}/u,
  lowercase: /\p{Ll}/u,
  uppercase: /\p{Lu}/u,
  // Punctuation and symbol, which between them are what anybody means by "a
  // special character" — and which include the `-` and the `_` an eight-item
  // character class left out.
  symbol: /[\p{P}\p{S}]/u,
};

/** Whether one rule is satisfied. */
export function meetsRule(value: string, rule: PasswordRule): boolean {
  if (rule.kind === "length") {
    // Code points, not UTF-16 units. An emoji is one character to the person
    // who typed it and two to `String.prototype.length`.
    return [...value].length >= rule.length;
  }
  return TESTS[rule.kind].test(value);
}

/**
 * A stable identity for one rule — a React key, and what a test names.
 *
 * The length is part of it, so two length rules in one policy are two rows
 * rather than one row rendered twice. `key={index}`, which the source used, is
 * the thing this replaces.
 */
export function ruleId(rule: PasswordRule): string {
  return rule.kind === "length" ? `length-${rule.length}` : rule.kind;
}

/**
 * The message key for a rule, and the values it needs — never a sentence.
 *
 * The shape `schema-forms` already uses for validation, and for the same
 * reason: a rule that returned English would ship English into a Persian
 * panel, and the count in "at least eight characters" has to reach `Intl` to
 * be written in the reader's digits.
 */
export function ruleMessage(rule: PasswordRule): { key: string; values?: Record<string, number> } {
  return rule.kind === "length"
    ? { key: "rule-length", values: { count: rule.length } }
    : { key: `rule-${rule.kind}` };
}

/**
 * Every rule tested, counted, and reduced to one word.
 *
 * The band is computed from integers rather than from `met / total`, so a
 * policy of three rules lands on the same boundaries as one of four without a
 * float comparison deciding it. `none` is reserved for a field with nothing in
 * it: a password somebody has typed four characters of meets no rules yet and
 * is *weak*, not absent, and the two are different things to say.
 */
export function assessPassword(value: string, rules: readonly PasswordRule[]): PasswordAssessment {
  const results = rules.map((rule) => ({ rule, met: meetsRule(value, rule) }));
  const met = results.filter((result) => result.met).length;
  const total = results.length;

  const band: PasswordBand =
    value === "" || total === 0
      ? "none"
      : met === total
        ? "complete"
        : met * 3 <= total
          ? "weak"
          : met * 3 <= total * 2
            ? "fair"
            : "strong";

  return { results, met, total, band };
}
