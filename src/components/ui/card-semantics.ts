/**
 * The half of `Card` that can be silently wrong.
 *
 * Split out for the same reason `popover-labelling.ts` was: what a container
 * announces itself as is a decision with rules, and the rules are invisible in
 * a screenshot and unreachable from jsdom, which lays nothing out and has no
 * accessibility tree to ask. A class string can be reviewed by looking; "is
 * this a landmark, and does it have a name" cannot.
 *
 * Nothing here imports React. `card-semantics.test.ts` runs without a DOM.
 */

/** What `Card` renders as, once `asChild` is out of the way. */
export type CardElement = "div" | "section";

/** The five grounds a card can sit on. `neutral` is the panel's own surface. */
export type CardTone = "neutral" | "success" | "warning" | "danger" | "info";

export const CARD_TONES: readonly CardTone[] = [
  "neutral",
  "success",
  "warning",
  "danger",
  "info",
] as const;

/**
 * Heading levels a card title may take.
 *
 * `h1` is deliberately absent. There is one `h1` on a page and it is the page's
 * subject — `DetailShell` renders it. A card is always inside something, so a
 * card that claimed `h1` would either duplicate the page's heading or replace
 * it in the outline, and both read to a screen-reader user as a document with
 * two titles.
 */
export type CardHeadingLevel = 2 | 3 | 4 | 5 | 6;

export const DEFAULT_HEADING_LEVEL: CardHeadingLevel = 3;

/**
 * A level to a tag, with anything unusable falling back rather than emitting
 * nonsense.
 *
 * The fallback is not defensiveness for its own sake: the level usually arrives
 * from a caller computing it — `level={depth + 2}` in a nested list of cards —
 * and an off-by-one there produced `h7` in the source this was ported from's
 * cousins, which the browser renders as an unstyled inline element with no
 * heading semantics at all. Silently. Clamping keeps the outline valid and
 * keeps the card a heading, which is the property that matters.
 */
export function cardHeadingTag(level?: number): `h${CardHeadingLevel}` {
  if (typeof level !== "number" || !Number.isFinite(level)) {
    return `h${DEFAULT_HEADING_LEVEL}`;
  }
  const rounded = Math.round(level);
  const clamped = Math.min(6, Math.max(2, rounded)) as CardHeadingLevel;
  return `h${clamped}`;
}

export interface CardSemanticsInput {
  /** The whole card is one target — through `CardTarget`, or `asChild`. */
  interactive?: boolean;
  /**
   * The caller's element *is* the card. Only then is the card the control,
   * and only then may it say it is disabled; with `CardTarget` the control is
   * the target inside the title, which carries its own `disabled`.
   */
  asChild?: boolean;
  /** Only meaningful on the interactive form; a static box cannot be disabled. */
  disabled?: boolean;
  /** Whatever the caller passed through. Their name always wins. */
  ariaLabel?: string;
  ariaLabelledBy?: string;
}

export interface CardSemantics {
  element: CardElement;
  /** Emitted only where it is true; `aria-disabled="false"` is noise. */
  ariaDisabled?: true;
}

/**
 * Which element a card is, and whether it says it is disabled.
 *
 * **A card is a `<div>` unless the caller gave it a name.** This is the rule
 * worth writing down, because the tempting version — "a card is a
 * `<section>`" — is worse than doing nothing. A `<section>` with an accessible
 * name is a `region` landmark; a `<section>` without one is a generic container
 * that a screen reader skips. So the tag alone buys nothing, and a list of
 * twelve cards rendered as twelve `<section>` elements either adds twelve
 * unnamed nothings or, once someone "fixes" it by labelling them all, twelve
 * landmarks to a rotor built for the handful of regions a page really has.
 *
 * What actually gives a card structure is `CardTitle`, which renders a real
 * heading. Headings are how a screen-reader user moves through a page of
 * cards, they cost nothing, and they cannot be forgotten by a caller who never
 * writes the wiring. The landmark stays available for the one card in fifty
 * that genuinely is a region of the page — and that caller says so by passing
 * `aria-label` or `aria-labelledby`, which is exactly the opt-in signal this
 * reads.
 *
 * The interactive form takes neither: its control is a `CardTarget` in the
 * title, or with `asChild` a `<Link>` that is the card, and wrapping a control
 * in a landmark is not a thing. Its name comes from its own content.
 */
export function cardSemantics({
  interactive = false,
  disabled = false,
  asChild = false,
  ariaLabel,
  ariaLabelledBy,
}: CardSemanticsInput = {}): CardSemantics {
  const named = isNonEmpty(ariaLabel) || isNonEmpty(ariaLabelledBy);

  return {
    element: !interactive && named ? "section" : "div",
    // `disabled` on a static card is meaningless and is dropped rather than
    // announced: `aria-disabled` on a `<div>` nobody can interact with tells a
    // screen reader that something unreachable is unavailable, which is a
    // sentence with no consequence attached to it.
    ...(interactive && disabled && asChild ? { ariaDisabled: true as const } : {}),
  };
}

/**
 * A name has to be a name. `aria-label=""` and `aria-label="   "` are both
 * "the caller passed the prop and gave nothing", and treating either as an
 * opt-in produces the unnamed landmark this whole rule exists to avoid.
 */
function isNonEmpty(value: string | undefined): boolean {
  return typeof value === "string" && value.trim().length > 0;
}
