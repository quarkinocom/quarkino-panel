/**
 * What a ratio *is*, once a caller has finished being vague about it.
 *
 * Split out of `aspect-ratio.tsx` for the reason `status-readout-side.ts` and
 * `toolbar-hint.ts` were: this is the half that can be **wrong** rather than
 * merely ugly, and it is the half a test can hold. jsdom lays nothing out, so a
 * component test cannot ask how tall the box came out — but it can ask what
 * this function does with `"16:9"`, with `1.5`, and with the `NaN` that arrives
 * the day a server sends an image record without a height.
 */

/**
 * The ratios worth naming.
 *
 * Landscape only, and that is a decision rather than an oversight: these are
 * the shapes a panel reserves space in — a thumbnail, a map pane, a chart, an
 * embed — and every one of them is wider than it is tall. Portrait is a real
 * case and it is spelled `ratio={3 / 4}`, because inventing `"3:4"`, `"2:3"`
 * and `"9:16"` would put five more cells in the catalogue matrix to say what
 * one number already says.
 */
export const NAMED_RATIOS = ["1:1", "4:3", "3:2", "16:9", "21:9"] as const;

export type NamedAspectRatio = (typeof NAMED_RATIOS)[number];

/** A name, or the number only the server knows. */
export type AspectRatioProp = NamedAspectRatio | number;

/**
 * What the component falls back to, and what `<AspectRatio>` uses unasked.
 *
 * 16:9 because it is the shape of nearly everything that arrives with pixels
 * attached, and because a wrong-but-present box is recoverable where a
 * collapsed one is not.
 */
export const DEFAULT_ASPECT_RATIO: NamedAspectRatio = "16:9";

/**
 * Resolve a ratio to the number CSS wants.
 *
 * The guard is the point of this file. `ratio={media.width / media.height}` is
 * the case a Tailwind class cannot cover and therefore the case this component
 * exists for — and it is one missing field away from `NaN`, one placeholder
 * record away from `0`, and one transposed subtraction away from a negative.
 * All three reach CSS as an invalid `aspect-ratio`, which is dropped, which
 * leaves a block box with no height: **the content vanishes and nothing
 * anywhere reports it.**
 *
 * So an unusable ratio falls back to the default rather than propagating. That
 * is deliberately not an exception: a layout primitive that throws takes the
 * screen down over one bad thumbnail, and a box of the wrong shape is a defect
 * somebody can see and fix.
 */
export function aspectRatioValue(ratio: AspectRatioProp = DEFAULT_ASPECT_RATIO): number {
  const resolved = typeof ratio === "number" ? ratio : parseNamedRatio(ratio);
  // `Number.isFinite` rather than `> 0 && !isNaN`: it rejects `Infinity` too,
  // which is what `w / 0` produces and which CSS accepts happily as a box of
  // zero height.
  if (!Number.isFinite(resolved) || resolved <= 0) {
    return parseNamedRatio(DEFAULT_ASPECT_RATIO);
  }
  return resolved;
}

/**
 * `"16:9"` → 1.777…
 *
 * Written to survive a string TypeScript did not actually check — a value read
 * from a manifest, a fixture, or an untyped `props` spread is a `string` at
 * runtime whatever the union says. Anything that does not parse returns `NaN`
 * and is caught by the guard above rather than by a cast.
 */
function parseNamedRatio(ratio: string): number {
  const parts = ratio.split(":");
  // Exactly two, checked rather than destructured. `"16:9:2"` destructures to
  // 16 and 9 and resolves to a perfectly plausible 1.777 — which is the worst
  // kind of wrong, because the author meant something else and nothing said so.
  if (parts.length !== 2) return Number.NaN;
  return Number(parts[0]) / Number(parts[1]);
}
