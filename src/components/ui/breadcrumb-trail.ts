/**
 * Which crumbs a trail shows, which it hides, and which separators mirror.
 *
 * Split out of `breadcrumb.tsx` for the reason `toolbar-hint.ts` and
 * `status-readout-side.ts` were: this is the half that can be *wrong* rather
 * than merely ugly, and it is the half a test can hold. jsdom lays nothing
 * out, so a component test cannot ask which crumbs ended up on screen — but it
 * can ask what these functions decide when handed a list and a cap, which is
 * where every mistake worth catching lives.
 *
 * The source this was ported from had no arithmetic at all: the author of the
 * demo picked which three crumbs to hide and wrote the ellipsis in by hand. A
 * caller who forgets to do that ships a trail that pushes the page sideways,
 * and `responsive` is flat that the page body never scrolls sideways.
 */

/** The three separators the five source treatments used between them. */
export type BreadcrumbSeparatorKind = "chevron" | "slash" | "dot";

/**
 * Whether a separator has to be mirrored in a right-to-left trail.
 *
 * Only the chevron does, and the distinction is the whole reason this is a
 * declaration rather than a class string somebody reads past. A chevron is an
 * arrow: it points the way the trail runs, so in Persian it points the other
 * way. A `/` and a `·` are not arrows — they are punctuation between two
 * words, and they look identical from either side. Mirroring them would be a
 * bug invented to fix a bug that was not there, and it is exactly the kind of
 * over-correction that follows the first time somebody is told to mirror
 * something.
 *
 * `a11y-rtl`'s rule stated as data: an inline side mirrors, a symbol does not
 * unless it encodes one.
 */
export const SEPARATOR_MIRRORS: Record<BreadcrumbSeparatorKind, boolean> = {
  chevron: true,
  slash: false,
  dot: false,
};

/**
 * What a trail draws: some crumbs, then possibly a menu of hidden ones, then
 * the rest.
 *
 * `lead` and `tail` are rendered in order with the hidden menu between them.
 * When nothing is collapsed, `hidden` and `tail` are empty and `lead` holds
 * the whole trail — so the renderer walks one shape and never asks whether it
 * is in the collapsed case.
 */
export interface CollapsedTrail<T> {
  /** Shown before the ellipsis. The root, when anything is hidden at all. */
  lead: T[];
  /** Behind the menu, in trail order — root-most first, as they read. */
  hidden: T[];
  /** Shown after the ellipsis. Empty when nothing is hidden. */
  tail: T[];
}

/**
 * The fewest crumbs a collapsed trail can show.
 *
 * Where you started and where you are. Below two there is nothing left to
 * collapse *between*, so a smaller cap is clamped up rather than honoured — a
 * trail that hid its own current page would be a breadcrumb that answers
 * neither of the two questions it exists to answer.
 */
export const MIN_VISIBLE = 2;

/**
 * An ellipsis is only worth it when it hides more than one crumb.
 *
 * Hiding a single crumb trades a word the operator can already read for a
 * control they have to open, and the ellipsis is about as wide as the crumb it
 * replaced — so the trail costs a click and saves nothing. The rule is that
 * `maxItems` is a target rather than a hard ceiling, and it may be exceeded by
 * exactly one.
 */
export const MIN_HIDDEN = 2;

/**
 * Decide which crumbs stay on screen.
 *
 * Keeps the **root** and the **last `maxItems - 1`**, because those are the two
 * questions a trail answers — where the hierarchy starts, and the last steps
 * back up from where you are. The middle is what nobody reads and what grows
 * without bound on a deep record.
 *
 * `maxItems <= 0` opts out entirely: a caller who knows their trail is three
 * deep forever should not pay for a menu, and saying so explicitly is better
 * than passing a number large enough to never trigger.
 */
export function collapseTrail<T>(items: T[], maxItems: number): CollapsedTrail<T> {
  const whole: CollapsedTrail<T> = { lead: items, hidden: [], tail: [] };

  // Not a cap at all, or a trail already short enough. `Number.isFinite`
  // rather than a truthiness check: `Infinity` is a reasonable way to say
  // "never collapse" and would otherwise slice with a non-integer.
  if (!Number.isFinite(maxItems) || maxItems <= 0) return whole;

  const cap = Math.max(MIN_VISIBLE, Math.floor(maxItems));
  if (items.length <= cap) return whole;

  // One for the root, the rest at the end. `cap - 1` is at least 1 because
  // `cap` is at least 2, so `tail` is never empty and the current page is
  // never the thing that got hidden.
  const tail = items.slice(items.length - (cap - 1));
  const hidden = items.slice(1, items.length - (cap - 1));

  if (hidden.length < MIN_HIDDEN) return whole;

  return { lead: items.slice(0, 1), hidden, tail };
}

/**
 * Whether a crumb is the one the operator is already on.
 *
 * The **last** crumb, always — whatever `href` the caller passed for it. A
 * page that links to itself is a dead click that also costs a history entry,
 * and callers building a trail from a route table pass an href for every level
 * because that is what a route table has.
 */
export function isCurrentCrumb(index: number, total: number): boolean {
  return index === total - 1;
}
