/**
 * Chart colour, from the token layer and nowhere else.
 *
 * `dataviz` calls a library's default palette a visual regression against a
 * designed token layer, and the rule it is most emphatic about is that **status
 * colour and categorical colour are different systems**: a series meaning
 * "failed" is the danger token, never series-colour-three. A palette index must
 * not decide meaning.
 *
 * Tokens live in CSS custom properties and ApexCharts wants colour strings, so
 * they are resolved at runtime — and **re-resolved when the theme changes**,
 * or every chart keeps the light palette after a switch to dark. A chart that
 * is correct until somebody toggles the theme is a chart that is wrong.
 */

/**
 * The ordered categorical palette, as token names.
 *
 * Six, because `dataviz` caps it there: past six the reader is matching
 * swatches rather than reading. Ordered so the first series is always the
 * primary — a chart with one series should look like the panel, not like a
 * arbitrary pick from a list.
 */
export const CATEGORICAL_TOKENS = [
  "--color-primary",
  "--color-info",
  "--color-success",
  "--color-warning",
  "--color-danger",
  "--color-foreground-subtle",
] as const;

export const CATEGORICAL_LIMIT = CATEGORICAL_TOKENS.length;

/** The semantic tones a series may claim. Meaning, not position. */
export type SeriesTone = "primary" | "info" | "success" | "warning" | "danger" | "neutral";

const TONE_TOKENS: Record<SeriesTone, string> = {
  primary: "--color-primary",
  info: "--color-info",
  success: "--color-success",
  warning: "--color-warning",
  danger: "--color-danger",
  neutral: "--color-foreground-subtle",
};

/** Tokens the chrome of every chart is drawn from — grid, axis, text. */
export const CHROME_TOKENS = {
  grid: "--color-border",
  axis: "--color-foreground-subtle",
  text: "--color-foreground-muted",
  surface: "--color-surface",
  /**
   * The emphasised category's guide and its label. The panel's ink
   * rather than an accent: a series may already be the accent, and an
   * emphasis in a series' own colour reads as a point of that series.
   */
  highlight: "--color-foreground",
} as const;

/**
 * The cap on a bar, in pixels, and it is deliberately **not** a radius token.
 *
 * The panel has four corner roles — `mark` 2, `control` 6, `panel` 8,
 * `surface` 12 — and this does not join them, because a role is a constant and
 * a bar's width is an outcome of the layout. Measured on the dashboard: a bar
 * is **14.6px** wide, so a semicircular cap is `r = 7.3` and `panel` and
 * `surface` cannot be drawn on it at all. The width follows
 * `0.39 × (plot width / categories) − 4` — the 4 being the transparent stroke
 * that separates neighbours — so on a 320px card the same bar is about 5px
 * across, where every one of the four roles is at or past the semicircle. A
 * corner language whose cap is a full round at one viewport and a hint at
 * another has stopped being a language exactly where it is applied.
 *
 * Nor is it a length converted from a token: a custom property computes to its
 * specified value (`.375rem`), so a chart would have to resolve it against the
 * root font size on every render, and the two things that need it most are the
 * two files a fork deletes.
 *
 * **5 is the template's own number and it is kept rather than chosen again.**
 * Nothing measured says it is wrong, and re-shaping a data mark needs a reason
 * of its own; what was wrong is that it lived twice in `src/demo/` and nowhere
 * in the primitive a fork actually inherits, so `ChartCanvas` drew square bars
 * and the two demo charts drew round ones and nobody had decided either.
 *
 * `borderRadiusApplication: "end"` belongs with it: the cap goes on the top of
 * the bar and not on the axis end, where a round corner would lift the bar off
 * its own baseline. **Bars start at zero**, which is the one thing `dataviz`
 * does say about them.
 */
export const BAR_CORNER = 5;

/**
 * More series than the palette holds.
 *
 * Refused rather than wrapped. A palette that silently repeats at seven paints
 * two different series in one colour, which is worse than saying so — the
 * reader cannot tell they are being lied to. Thrown in development and
 * truncated in production, the same shape as every other impossible request in
 * this codebase.
 */
export function assertSeriesLimit(count: number, label: string): void {
  if (count <= CATEGORICAL_LIMIT) return;
  const message =
    `${label} has ${count} series and the categorical palette holds ${CATEGORICAL_LIMIT}. ` +
    `Past six the reader matches swatches instead of reading — group the tail, or use small multiples.`;
  if (process.env.NODE_ENV !== "production") throw new Error(message);
  console.warn(message);
}

/**
 * A colour ApexCharts can parse, from a colour CSS is happy to hand over.
 *
 * **`#rrggbbaa` is the one form it cannot read.** Its colour helpers match a
 * hex with a regular expression and then take `.length` of the result, so an
 * eight-digit value gives `null.length` — the `TypeError: Cannot read
 * properties of null (reading 'length')` that took the dashboard's Statistics
 * chart apart. The throw happens inside the render, so the series draw and the
 * **axes never do**: no `.apexcharts-xaxis`, no `.apexcharts-yaxis`, a chart
 * with no numbers on it.
 *
 * It only shows in dark, and that is not a coincidence. Measured across both
 * themes: five tokens are eight-digit in `.dark` and six-digit in `:root` —
 * `--color-primary-subtle` `#465fff26` against `#ecf3ff`, and the same for
 * `info`, `success`, `warning` and `danger`. The dark tier expresses a subtle
 * fill as the tone at 15% over the surface; the light tier has a solid tint
 * for it. Both are right, and only one of them is a string ApexCharts reads.
 *
 * `rgba()` rather than dropping the alpha, because the alpha is the token's
 * meaning: `-subtle` at full opacity is the tone, which is not a subtle
 * anything. A caller that wants opacity control still has `fill.gradient`.
 *
 * Pure, exported and tested without a DOM: the failure it prevents is a
 * *string* one, and this repo does not put arithmetic somewhere only a browser
 * can reach it.
 */
export function toChartColour(value: string): string {
  const channels =
    bytes(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(value), (pair) =>
      parseInt(pair, 16),
    ) ??
    bytes(/^#([0-9a-f])([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(value), (digit) =>
      parseInt(digit + digit, 16),
    );
  if (!channels) return value;
  const [r, g, b, a] = channels;
  return `rgba(${r}, ${g}, ${b}, ${round(a / 255)})`;
}

/**
 * The four captures of a match, parsed. A pattern with four required groups
 * that matched has all four, and this is where that is said once rather than
 * asserted at every read.
 */
function bytes(
  match: RegExpExecArray | null,
  parse: (capture: string) => number,
): [number, number, number, number] | null {
  const [, r, g, b, a] = match ?? [];
  return r && g && b && a ? [parse(r), parse(g), parse(b), parse(a)] : null;
}

/** The categorical token at a position, wrapping past the last. */
function categorical(position: number): (typeof CATEGORICAL_TOKENS)[number] {
  // A remainder by the length is always an index the list has.
  return CATEGORICAL_TOKENS[position % CATEGORICAL_LIMIT] ?? CATEGORICAL_TOKENS[0];
}

/** Three places, so the string is stable and a test can name it. */
function round(alpha: number): number {
  return Math.round(alpha * 1000) / 1000;
}

/**
 * Resolve a token to the colour it currently means.
 *
 * Browser only. On the server there is no computed style and no chart either —
 * every chart is `ssr: false`, so this is never reached during rendering.
 *
 * Everything goes out through `toChartColour`, because the token layer is the
 * only place that knows a value came from CSS and the chart layer is the only
 * place that cares what ApexCharts can read. Putting the conversion at the
 * call sites would mean remembering it once per chart, which is the failure
 * `chart-numbers.ts` already records for number formatting.
 */
export function resolveToken(token: string, element?: Element): string {
  if (typeof window === "undefined") return "";
  const target = element ?? document.documentElement;
  return toChartColour(getComputedStyle(target).getPropertyValue(token).trim());
}

/**
 * The colours for a set of series.
 *
 * Tones win where they are given, because meaning outranks position. A series
 * with no tone takes the next categorical colour — and the index it takes is
 * its position among the *untoned* series, so adding a semantic series does
 * not silently recolour every other one.
 */
export function seriesColours(
  tones: readonly (SeriesTone | undefined)[],
  element?: Element,
): string[] {
  let next = 0;
  return tones.map((tone) => {
    if (tone) return resolveToken(TONE_TOKENS[tone], element);
    const token = categorical(next);
    next += 1;
    return resolveToken(token, element);
  });
}

/** Which token each series would use, without resolving. What a test can check. */
export function seriesTokens(tones: readonly (SeriesTone | undefined)[]): string[] {
  let next = 0;
  return tones.map((tone) => {
    if (tone) return TONE_TOKENS[tone];
    const token = categorical(next);
    next += 1;
    return token;
  });
}
