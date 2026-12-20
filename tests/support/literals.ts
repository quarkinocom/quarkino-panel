/**
 * The no-literals rule.
 *
 * `design-system` states it in one line — *no component ever carries a hex
 * value or an arbitrary Tailwind value* — and `testing` names the test that
 * enforces it. This module is the rule itself, kept apart from the test that
 * applies it so the rule can be exercised against known-good and known-bad
 * source of its own (`tests/gates/literals-rule.test.ts`).
 *
 * That separation is deliberate. Four gates in this repo have been wrong, and
 * three of those were caught by accident. A rule with no fixtures of its own is
 * a rule nobody has proved either direction of.
 */

export interface Literal {
  line: number;
  text: string;
  /** What to do instead — the message the test prints. */
  hint: string;
}

export interface Escape {
  line: number;
  reason: string;
}

export interface LiteralScan {
  literals: Literal[];
  escapes: Escape[];
  /** Escapes whose reason is missing or too thin to review. */
  unexplained: Escape[];
}

/**
 * The marker that opts one line out. It carries a reason because the point is
 * not to silence the rule but to make the exception reviewable: an escape with
 * no argument behind it is a literal with extra steps.
 */
export const ESCAPE_MARKER = "design-system-escape:";

/** A reason shorter than this is not a reason. */
const MIN_REASON_LENGTH = 15;

/**
 * Bracket syntax in Tailwind v4 is two different things wearing one pair of
 * brackets:
 *
 *   data-[state=open]:bg-surface   a *variant* — a selector, not a value
 *   max-w-[250px]                  an arbitrary *value* — what this rule bans
 *
 * The difference is the colon that follows the closing bracket, so the scan
 * reads one character past the match rather than trying to enumerate every
 * variant name (`data-`, `group-data-`, `peer-has-`, `aria-`, `supports-`,
 * `in-`, `not-`, `@`…) — a list that would be out of date by the next minor.
 */
const ARBITRARY_VALUE = /(?<![\w-])(-?[a-zA-Z][a-zA-Z0-9-]*)-\[([^\]]*)\]/g;

/**
 * A bracket that resolves through something outside the design system is not a
 * literal. `rounded-[inherit]` inherits whatever radius token the parent
 * resolved; `[var(--radix-…)]` reads a value the library publishes; and
 * `[env(safe-area-inset-bottom)]` is the device telling us where its rounded
 * corner is. None of the three is a number somebody chose, and no token could
 * carry any of them.
 */
const NOT_A_VALUE =
  /^(?:inherit|initial|unset|revert|revert-layer|auto|none|var\(--[\w-]+\)|env\([\w-]+\)|--[\w-]+)$/;

/**
 * What follows the closing bracket when the brackets were a *selector*.
 *
 * A colon, almost always. But Tailwind lets a group or a peer be named —
 * `group-data-[state=checked]/checkbox:bg-primary` — and the name goes between
 * the bracket and the colon. Without this the rule read the `/checkbox` as
 * "not a colon", called the selector a value, and reported forty-six offences
 * in one component that carried no literal at all.
 *
 * The name is deliberately not a bare `[^:]*`: an opacity modifier is also a
 * slash, and `bg-primary/[0.03]` must stay a finding. A Tailwind group name is
 * an identifier, so requiring one is what keeps the two apart.
 */
const VARIANT_TAIL = /^(?:\/[a-zA-Z][\w-]*)?:/;

/**
 * `bg-white/[0.03]` — the same escape, worn as an opacity. Tailwind takes any
 * integer percentage on the scale (`/3`), so the brackets buy nothing here.
 *
 * The lookbehind is what makes this a rule about *utilities* — and it is a
 * lookbehind rather than a plain character so the reported text stays the
 * modifier itself rather than dragging the letter before it in.
 * Without it the pattern matched a regular expression literal — `= /[\u0000-…]`,
 * a character class in a URL-scheme check — and reported it as an arbitrary
 * opacity. An opacity modifier always follows a utility, so requiring one
 * character of it costs nothing and stops the rule reading code as CSS.
 */
const ARBITRARY_MODIFIER = /(?<=[\w\])])\/\[([^\]]*)\]/g;

const HEX = /#[0-9a-fA-F]+\b/g;
const HEX_LENGTHS = new Set([3, 4, 6, 8]);

/**
 * A three-digit hex made only of decimal digits, sitting after a space.
 *
 * `#125` is a legal CSS colour and it is also how this repo names an issue,
 * and the collision only became reachable when the issue numbers reached three
 * digits — every `#63` and `#65` in a comment had been passing on length
 * alone. The first entry to write "#125" into a *string* rather than a comment
 * (comments are already blanked) took twenty-five false positives with it.
 *
 * The discriminator is where it sits, not what it says. A colour in this
 * source is always against a *quote* or a bracket — `fill="#000"`, `["#0f0"]`,
 * `color: "#123"` — and a reference to an issue is in prose. So a hex is
 * exempt only when all three hold: three or four digits, none of them a
 * letter, and prose in front of it.
 *
 * **An opening parenthesis is prose here, and that took a second false
 * positive to establish.** The first version accepted only whitespace, and
 * `` — which is how this repository writes a reference more often than
 * not — was reported as a colour in a prop description. Nothing in this source
 * puts a colour after `(`: a colour function spells its own name first, and
 * `rgb` is not valid CSS. A gate that cries wolf gets switched off, so
 * the false positive is the bug.
 *
 * What that gives up, stated rather than hidden: `#000` written after a space
 * inside a template literal is no longer caught. Six and eight digits still
 * are, whatever precedes them, and so is anything with an a–f in it.
 */
const ISSUE_REFERENCE = /(?:^|[\s(])#\d{3,4}$/;

const COLOUR_FUNCTION = /\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(/g;

/**
 * Blank every comment, keeping line breaks so line numbers survive.
 *
 * `check-hardcoded-strings` once reported the example inside its own doc
 * comment. A rule that flags its own explanation is a rule people delete the
 * explanation from.
 */
function blankComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "))
    .replace(/\/\/[^\n]*/g, (m) => " ".repeat(m.length));
}

function collectEscapes(source: string): Escape[] {
  const escapes: Escape[] = [];
  source.split("\n").forEach((line, index) => {
    const at = line.indexOf(ESCAPE_MARKER);
    if (at === -1) return;
    const reason = line
      .slice(at + ESCAPE_MARKER.length)
      .replace(/\*\/\s*$/, "")
      .trim();
    escapes.push({ line: index + 1, reason });
  });
  return escapes;
}

/**
 * Scan one file's source. Returns what it found rather than throwing, so the
 * test can report every offence in the repo at once instead of the first.
 */
export function scanForLiterals(source: string): LiteralScan {
  const escapes = collectEscapes(source);
  const scanned = blankComments(source);

  // An escape covers its own line and the next line that carries code. The
  // "next line" rather than "line + 1" is what lets a reason wrap: a three-line
  // comment above the class string still guards the class string, and a marker
  // at the end of the line guards that line.
  const lines = scanned.split("\n");
  const escaped = new Set<number>();
  for (const { line } of escapes) {
    escaped.add(line);
    for (let next = line; next < lines.length; next++) {
      if (lines[next].trim() !== "") {
        escaped.add(next + 1);
        break;
      }
    }
  }

  const lineAt = (index: number) => scanned.slice(0, index).split("\n").length;

  const literals: Literal[] = [];
  // `bg-[#fff]` is an arbitrary value *and* a hex. Reporting it twice would
  // teach people that the count is noise, so a match inside one already
  // reported is dropped.
  const reported: Array<[number, number]> = [];
  const add = (index: number, text: string, hint: string) => {
    if (reported.some(([from, to]) => index >= from && index < to)) return;
    reported.push([index, index + text.length]);
    const line = lineAt(index);
    if (escaped.has(line)) return;
    literals.push({ line, text, hint });
  };

  for (const match of scanned.matchAll(ARBITRARY_VALUE)) {
    const [whole, utility, value] = match;
    // A variant, not a value: the bracket is followed by `:` — or by the name
    // of a group or peer and then the `:`.
    if (VARIANT_TAIL.test(scanned.slice(match.index + whole.length))) continue;
    if (NOT_A_VALUE.test(value.trim())) continue;
    add(
      match.index,
      whole,
      `arbitrary value on \`${utility}\` — use a scale step, add a token, or ` +
        `an @utility in globals.css`,
    );
  }

  for (const match of scanned.matchAll(ARBITRARY_MODIFIER)) {
    add(
      match.index,
      match[0],
      "arbitrary opacity — Tailwind takes a percentage on the scale (`/3`, `/8`)",
    );
  }

  for (const match of scanned.matchAll(HEX)) {
    const digits = match[0].length - 1;
    if (!HEX_LENGTHS.has(digits)) continue;
    if (ISSUE_REFERENCE.test(scanned.slice(0, match.index + match[0].length))) continue;
    add(
      match.index,
      match[0],
      "hex colour — use a semantic token (`text-foreground`, `fill-current`, …)",
    );
  }

  for (const match of scanned.matchAll(COLOUR_FUNCTION)) {
    add(match.index, `${match[0]}…)`, "colour function — use a semantic token");
  }

  return {
    literals,
    escapes,
    unexplained: escapes.filter(({ reason }) => reason.length < MIN_REASON_LENGTH),
  };
}
