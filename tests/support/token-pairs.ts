/**
 * Border colours and the fills they are drawn on, read out of class strings.
 *
 * `--app-border` and `--app-surface-raised` are the same value in dark,
 * so ten class strings across eight files asked for an edge and were drawn
 * none. Every gate was green, and each one had a reason to be — both sides are
 * correct semantic tokens, so `check-brand-palette` has nothing to say; the
 * visual suite records both values and has no rule that two of them must
 * differ; and it is not a WCAG failure, so the a11y sweep does not look.
 *
 * The rule is deliberately about the **call site** rather than about the tier.
 * `design-system` says dark separates surfaces by lightness rather than by
 * border, so a border token that equals a raised surface is arguably that
 * intent written down — what cannot be defended is a component naming both in
 * one breath. Moving the token instead would move every edge in the theme.
 */

/**
 * A Tailwind variant prefix — `hover:`, `data-[state=on]:`, `dark:` — or the
 * empty string for a utility that always applies.
 *
 * Utilities are compared **within a state**: an unprefixed border is in force
 * during `hover:`, which is exactly how four of the ten call sites lost
 * their edge only while a pointer was on them.
 */
type State = string;

export interface ClassUse {
  /** Repo-relative, so a failure message is clickable. */
  path: string;
  line: number;
  /** The variant the pair applies under; "" is the resting state. */
  state: State;
  /** Semantic token names, as `--color-*`. */
  border: string;
  fill: string;
}

/**
 * What separates one class-string token from the next.
 *
 * Split rather than matched with a boundary: a leading `(?:^|\s)` consumes the
 * space between two utilities, so `matchAll` skips every second one — and the
 * first draft of this rule did exactly that, finding 17 pairs where there are
 * 33 and missing every class string that opens with a quote. Splitting cannot
 * have that fault.
 */
const SEPARATORS = /[\s"'`{}(),;]+/;

/**
 * An optional stack of variants, then the utility.
 *
 * The variant half is matched loosely on purpose — `data-[state=checked]:`
 * and `@2xl:` are both states this rule has to keep apart, and enumerating
 * Tailwind's variants here would be a list that rots. What matters is only
 * that two utilities carrying the *same* prefix apply together.
 */
const UTILITY = /^((?:[\w@-]+(?:-\[[^\]\s]*\])?:)*)(border|bg)-([a-z][\w-]*)$/;

/**
 * Utilities whose third part is a width, a style or a side rather than a
 * colour. `border-2`, `border-b` and `border-dashed` are not colours, and
 * `bg-transparent` and `bg-current` are not tokens.
 */
const NOT_A_COLOUR =
  /^(?:0|2|4|8|t|r|b|l|s|e|x|y|solid|dashed|dotted|double|hidden|none|collapse|separate|transparent|current|inherit|clip|fixed|local|scroll|contain|cover|center|repeat|no|auto|origin|blend|gradient|linear|radial|conic|control|indicator)$/;

/**
 * The colour pairs a source file asks the browser to draw together.
 *
 * `isToken` decides what counts — it is the semantic tier, handed in rather
 * than hardcoded, so a token added to `globals.css` is covered here without
 * anybody remembering to add it.
 */
export function readClassPairs(
  path: string,
  source: string,
  isToken: (token: string) => boolean,
): ClassUse[] {
  const uses: ClassUse[] = [];

  source.split("\n").forEach((text, index) => {
    const borders = new Map<State, string>();
    const fills = new Map<State, string>();

    for (const word of text.split(SEPARATORS)) {
      const match = UTILITY.exec(word);
      if (!match) continue;
      const [, variants, kind, name] = match;
      if (NOT_A_COLOUR.test(name)) continue;
      const token = `--color-${name}`;
      if (!isToken(token)) continue;
      // Last one wins, which is what the cascade does with two utilities
      // setting one property under one variant.
      (kind === "border" ? borders : fills).set(variants, token);
    }

    if (borders.size === 0 || fills.size === 0) return;

    // Every state either side names, plus the resting state, because a fill
    // that only exists on hover is still drawn against the resting border.
    const states = new Set<State>(["", ...borders.keys(), ...fills.keys()]);
    for (const state of states) {
      const border = borders.get(state) ?? borders.get("");
      const fill = fills.get(state) ?? fills.get("");
      if (!border || !fill) continue;
      // One token named twice is a solid control, not a missing edge.
      //
      // `border-primary bg-primary` is a filled radio dot, a filled star and a
      // completed stepper step, and in all three the border is a *size* device:
      // it keeps the filled control the same box as the unfilled one beside it.
      // Measured before this line existed, those three were the only collisions
      // the rule reported, and reporting components that work is how a gate gets
      // switched off. Asking for two different tokens and being given one colour
      // is the defect; asking for one is a decision.
      if (border === fill) continue;
      uses.push({ path, line: index + 1, state, border, fill });
    }
  });

  return uses;
}

/**
 * The ink a line asks for and the fill it asks for underneath it.
 *
 * `tokens.test.ts` measures `--color-on-primary` on `--color-primary` and every
 * other pairing the *tier* declares, and that table was green for as long as a
 * primary button in dark read **2.9:1 while a pointer was on it**. The
 * pairing it missed is not a token, it is a class string: `bg-primary
 * text-on-primary hover:bg-primary-hover` names one ink and two fills, and only
 * the resting one had ever been a row in a table.
 *
 * So the same call-site reading `readClassPairs` does for the earlier borders, one
 * property over — and the `State` machinery is the whole point rather than a
 * detail. A `hover:` fill is measured against the ink in force during hover,
 * which is the unprefixed one, and that is a number nothing in this repository
 * could produce before: axe walks a page as loaded, and the visual suite
 * photographs a resting frame.
 *
 * Two things it deliberately does not read:
 *
 * - **A fill with an opacity modifier** (`bg-primary/20`). What is behind it is
 *   the caller's ground, and a static rule that guessed the page would report a
 *   number the screen does not have.
 * - **The difference between normal and large text.** WCAG allows 3:1 at 18.66px
 *   bold or 24px, and nothing in this tree relies on it. If something one day
 *   does, the escape is a written reason on `a11y-suppressions`' terms rather
 *   than a font-size heuristic read out of a class string.
 */
export interface InkUse {
  path: string;
  line: number;
  /** The variant the pair applies under; "" is the resting state. */
  state: State;
  /** Semantic token names, as `--color-*`. */
  ink: string;
  fill: string;
}

/**
 * An optional `!`, an optional stack of variants, another optional `!`, the
 * utility, and a trailing `!`.
 *
 * Both spellings of the important marker, because `globals.css` has both:
 * `@apply !bg-primary` in one declaration and `dark:active:border-gray-800!`
 * three lines above it. A rule that read only one of them would silently skip
 * the FullCalendar button, which is one of the four call sites an earlier issue is about.
 */
const INK_UTILITY = /^!?((?:[\w@-]+(?:-\[[^\]\s]*\])?:)*)!?(text|bg)-([a-z][\w-]*?)!?$/;

export function readInkFills(
  path: string,
  source: string,
  isToken: (token: string) => boolean,
): InkUse[] {
  const uses: InkUse[] = [];

  source.split("\n").forEach((text, index) => {
    const inks = new Map<State, string>();
    const fills = new Map<State, string>();

    for (const word of text.split(SEPARATORS)) {
      const match = INK_UTILITY.exec(word);
      if (!match) continue;
      const [, variants, kind, name] = match;
      const token = `--color-${name}`;
      if (!isToken(token)) continue;
      // Last one wins, which is what the cascade does with two utilities
      // setting one property under one variant.
      (kind === "text" ? inks : fills).set(variants, token);
    }

    if (inks.size === 0 || fills.size === 0) return;

    // Every state either side names, plus the resting state: an ink that is
    // only declared at rest is still the ink a `hover:` fill is read through,
    // which is exactly the pair an earlier issue is.
    const states = new Set<State>(["", ...inks.keys(), ...fills.keys()]);
    for (const state of states) {
      const ink = inks.get(state) ?? inks.get("");
      const fill = fills.get(state) ?? fills.get("");
      if (!ink || !fill) continue;
      uses.push({ path, line: index + 1, state, ink, fill });
    }
  });

  return uses;
}

/**
 * A fill role used as the colour of *words*.
 *
 * `--color-danger` and its siblings are fills. `-strong` is the step for text,
 * and it exists because an earlier issue measured five of six `StatusChip` tones between
 * 3.34 and 4.44 while they were being read. An earlier issue is the same defect one layer
 * up: `text-danger` reads **4.2 on a card in dark** and 4.7 on the page, and
 * `PreviewFrame` paints its cell `bg-background`, so the a11y sweep is green on
 * the one ground the defect is not on.
 *
 * The token tables in `tokens.test.ts` cannot catch this. They measure what a
 * token *is*, and the offence is what a component *does with it* — the same
 * token is a paragraph in `form-field.tsx` and a toast icon in `toast.tsx`, and
 * as a glyph it is WCAG 1.4.11 at 3:1, which every tone clears.
 *
 * So the rule reads the shape instead: a fill role inside a `className=`
 * **string literal**. Measured across the repo, that separates the two uses
 * exactly — all eight text call sites were written that way, and all nine glyph
 * ones are entries in a lookup object or a branch of a ternary, because a tone
 * chosen per variant is never a literal in the markup.
 *
 * It is a shape rather than a proof, so it is deliberately porous in one
 * direction and escapable in the other: `className={cn("text-danger")}` slips
 * through, and an icon that genuinely wants the fill role says why on the line.
 */
export interface ToneUse {
  path: string;
  line: number;
  /** The utility as written, e.g. `text-danger`. */
  utility: string;
}

export function readFillRolesAsText(
  path: string,
  source: string,
  isFillRole: (role: string) => boolean,
  escapedLines: ReadonlySet<number>,
): ToneUse[] {
  const uses: ToneUse[] = [];

  source.split("\n").forEach((text, index) => {
    if (escapedLines.has(index + 1)) return;
    // Re-scan the whole attribute value, not just its first utility: the
    // defect found in the auth forms was `hover:text-primary` sitting *after*
    // a correct `text-primary-strong` in the same string.
    for (const attribute of text.matchAll(/className=\{?"([^"]*)"/g)) {
      for (const word of attribute[1].split(SEPARATORS)) {
        const match = /^((?:[\w@-]+(?:-\[[^\]\s]*\])?:)*)text-([a-z][\w-]*)$/.exec(word);
        if (!match) continue;
        if (!isFillRole(`--color-${match[2]}`)) continue;
        uses.push({ path, line: index + 1, utility: word });
      }
    }
  });

  return uses;
}
