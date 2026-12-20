/**
 * Chart text that grows when the reader asks for larger text.
 *
 * Everything else in the panel sizes its type in `rem`, so a reader who sets a
 * larger default font size in their browser gets larger text. ApexCharts does
 * not: every label it draws is an SVG `font-size` attribute written in `px`
 * from its own defaults, so at a 200% root the axis labels, the legend and the
 * tooltip stayed exactly where they were while every sentence around them
 * doubled. Measured on the dashboard and on `/catalog/ChartCanvas`: every
 * chart label, and nothing else, did not grow.
 *
 * **The size is resolved here, in `px`, and never handed to Apex as `rem`.**
 * Apex `parseFloat`s a font size for its own offsets — the y-axis title's
 * position, a gauge's value line — so `"0.75rem"` would reach its arithmetic as
 * `0.75`. The same bargain `resolveToken` makes for colour: Apex wants a
 * resolved value, so the panel resolves it.
 *
 * **At the default 16px root the answer is Apex's own number**, raised to the
 * panel's 12px floor, so nothing a chart draws moves for anybody who has not
 * asked for larger text except what was under that floor. The panel's
 * density is deliberately not applied: chart text has never followed it, and a
 * change to what a chart looks like at the default size is a design decision of
 * its own rather than a side effect of this one.
 *
 * The root is read when the options are built. A reader changes the browser's
 * font size between visits, not in the middle of one, and a chart re-reads it
 * on the next page it draws.
 */

/**
 * The smallest text a chart draws, in px at the 16px root: the panel's own
 * floor (`--app-text-floor`), so a y-axis label is not the one piece of
 * text on a screen allowed under it. Apex's y-axis default is 11px, and it is
 * lifted to this; a caller's size under it is lifted too, and a zero stays a
 * zero, because that is how a caller hides a title.
 */
export const CHART_TEXT_FLOOR_PX = 12;

/** `px` at the 16px root, raised to the floor, against the reader's root. */
export function chartTextPx(px: number, scale = rootTextScale()): number {
  return (px === 0 ? 0 : Math.max(px, CHART_TEXT_FLOOR_PX)) * scale;
}

/** The reader's root font size over the 16px the scale is written against. */
export function rootTextScale(): number {
  if (typeof document === "undefined") return 1;
  const size = Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
  return Number.isFinite(size) && size > 0 ? size / 16 : 1;
}

/**
 * Every text slot the panel's charts draw, and Apex's default for it — read out
 * of `apexcharts/src/modules/settings/Options.js`, because a slot left out keeps
 * Apex's fixed size and a default written down wrong moves a chart at 16px.
 *
 * `present` marks a slot whose parents are never created: a radial bar's labels
 * live under `plotOptions.radialBar`, and writing that into every line chart's
 * options would be configuration nobody asked for. Where the caller does have a
 * radial bar, each of its labels is sized whether or not the caller sized it.
 */
const SLOTS: readonly { path: readonly string[]; px: number; present?: true }[] = [
  { path: ["xaxis", "labels", "style"], px: 12 },
  { path: ["xaxis", "title", "style"], px: 12 },
  { path: ["yaxis", "labels", "style"], px: 11 },
  { path: ["yaxis", "title", "style"], px: 11 },
  { path: ["legend"], px: 12 },
  { path: ["tooltip", "style"], px: 12 },
  { path: ["dataLabels", "style"], px: 12 },
  { path: ["plotOptions", "radialBar", "dataLabels", "name"], px: 16, present: true },
  { path: ["plotOptions", "radialBar", "dataLabels", "value"], px: 14, present: true },
  { path: ["plotOptions", "radialBar", "dataLabels", "total"], px: 16, present: true },
];

type Options = Record<string, unknown>;

function isObject(value: unknown): value is Options {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * `"12px"` → 12. Anything else is `undefined`, and the slot takes Apex's default:
 * a `rem` reaching Apex would be `parseFloat`ed into its offsets as a bare number.
 */
function pixels(value: unknown): number | undefined {
  if (typeof value === "number") return value;
  if (typeof value !== "string") return undefined;
  const match = /^(\d+(?:\.\d+)?)px$/.exec(value.trim());
  return match?.[1] === undefined ? undefined : Number(match[1]);
}

/**
 * `object` with `fontSize` set at `path`, copying each object on the way down
 * so the caller's options are never written to. An array on the way — Apex
 * takes `yaxis` as one axis or several — is followed into each element.
 */
function withSize(
  object: Options,
  path: readonly string[],
  px: number,
  scale: number,
  present: boolean,
): Options {
  const [key, ...rest] = path;
  if (key === undefined) {
    const own = pixels(object.fontSize);
    // A zero stays zero: `fontSize: "0px"` is how a caller hides a title.
    return { ...object, fontSize: `${chartTextPx(own ?? px, scale)}px` };
  }
  const next = object[key];
  if (Array.isArray(next)) {
    return {
      ...object,
      [key]: next.map((item: unknown) =>
        isObject(item) ? withSize(item, rest, px, scale, present) : item,
      ),
    };
  }
  if (!isObject(next)) {
    if (present) return object;
    return { ...object, [key]: withSize({}, rest, px, scale, present) };
  }
  return { ...object, [key]: withSize(next, rest, px, scale, present) };
}

/**
 * Apex options whose every text slot is sized against the reader's root.
 *
 * A size the caller set in `px` is scaled rather than replaced, so a chart that
 * chose 36px for a gauge's reading keeps choosing it and it grows with the rest.
 * `scale` is a parameter so a test can hold the arithmetic without a document.
 */
export function readableChartText<T extends object>(options: T, scale = rootTextScale()): T {
  let result: Options = Object.fromEntries(Object.entries(options));
  for (const slot of SLOTS) {
    result = withSize(result, slot.path, slot.px, scale, slot.present === true);
  }
  // Only sizes were changed, on copies of the objects that held them.
  return result as T;
}
