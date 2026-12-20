/**
 * Where a sparkline's points land, and where its last one is.
 *
 * Split out of `sparkline.tsx` for the reason `progress-value.ts`,
 * `pagination-window.ts` and `carousel-scroll.ts` were: jsdom lays nothing out
 * and will not be drawing an SVG, so a component test cannot be asked where
 * the line went — but it can be asked what one point, two identical points and
 * a series containing a `NaN` resolve to, which is where every mistake worth
 * catching is.
 */

/**
 * The drawn size, in the units the `viewBox` is in and the pixels the element
 * is given.
 *
 * The two are the same number on purpose. A sparkline scaled to its column
 * would change shape when an operator drags a column edge — one series reading
 * as two different trends — and stretching a `viewBox` with
 * `preserveAspectRatio="none"` turns the round endpoint marker into an
 * ellipse. So it is drawn at one size, and 72 × 24 is the size it is: about
 * three characters' worth of height, which is what a compact table row has to
 * spare.
 */
export const SPARKLINE_WIDTH = 72;
export const SPARKLINE_HEIGHT = 24;

/**
 * Kept clear of the box on the block axis so a 1.5px stroke and a 2px endpoint
 * marker are not sliced in half by the edge at the series maximum.
 */
const PADDING = 3;

export interface SparklineGeometry {
  /** `x,y x,y …`, ready for a `<polyline points>`. */
  line: string;
  /** Where the series has got to — the point that gets the marker. */
  last: { x: number; y: number };
}

/**
 * The series as coordinates.
 *
 * **The vertical scale is the series' own range, not zero to its maximum**,
 * and that is a decision `dataviz` frames rather than settles. Bars must start
 * at zero because a bar communicates a ratio and a truncated one misrepresents
 * it; a line *may* start elsewhere "when the variation is the subject", on the
 * condition that the axis says so. A sparkline has no axis to say it on — so
 * the condition is met a different way: `Sparkline` renders the first and last
 * values as text, so a reader is given the real numbers and the picture cannot
 * be read as a magnitude it never claimed.
 *
 * A flat series sits on the middle line. Drawing it at the bottom would make
 * "steady at 4,000" and "steady at nothing" the same picture, and the two are
 * opposite facts about a record.
 */
export function sparklinePath(points: readonly number[]): SparklineGeometry {
  const usable = points.filter((value) => Number.isFinite(value));
  // A caller with nothing to plot is handled before this is reached, and a
  // caller whose numbers are all unusable gets the same flat line as one whose
  // numbers never moved rather than a `NaN` in the markup — an `undefined`
  // coordinate in a `points` attribute makes the browser drop the whole path
  // silently, which is a blank cell nobody can explain.
  const values = usable.length > 0 ? usable : [0];

  const top = PADDING;
  const bottom = SPARKLINE_HEIGHT - PADDING;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min;
  const middle = (top + bottom) / 2;

  const coordinates = values.map((value, index) => {
    // One point has nowhere to travel, so it sits at the start rather than
    // dividing by zero and landing at `NaN`.
    const x = values.length === 1 ? 0 : (index / (values.length - 1)) * SPARKLINE_WIDTH;
    // SVG's y grows downward, so the larger value is the smaller coordinate.
    const y = span === 0 ? middle : bottom - ((value - min) / span) * (bottom - top);
    return { x: round(x), y: round(y) };
  });

  return {
    line: coordinates.map((point) => `${point.x},${point.y}`).join(" "),
    // Never empty — `values` holds at least the lone zero above — and the
    // fallback is exactly the point that lone zero draws.
    last: coordinates.at(-1) ?? { x: 0, y: round(middle) },
  };
}

/**
 * Two decimals, because a coordinate is written into markup that a snapshot
 * compares byte for byte, and `0.30000000000000004` is a diff nobody can read.
 */
function round(value: number): number {
  return Math.round(value * 100) / 100;
}
