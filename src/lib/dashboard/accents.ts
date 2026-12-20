import { parseColor } from "@/lib/branding/validate";

/**
 * The colours an operator may put on their own tile, and why they are not hexes.
 *
 * A widget's accent arrives from two places that must not be conflated. The
 * **server** may send one on the catalogue entry, and that is a hex, because the
 * contract's `color` is `["string", "null"]` with no `format` and no `pattern` —
 * whatever a backend stores, this panel has to be able to draw. The **operator**
 * picks one for themselves, and that choice is made inside this panel, which
 * makes it subject to this repo's rules rather than to a backend's.
 *
 * So an operator does not pick a hex:
 *
 * - **A hex does not re-theme.** It is the same value in light and in dark, and
 *   the whole argument of the token layer is that a component which names a
 *   colour directly will not follow a theme. A tile accent picked in light and
 *   unreadable in dark is that rule arriving through the data instead of
 *   through a class name, which does not make it a different rule.
 * - **A hex does not re-brand.** `--color-primary` is whatever the fork's
 *   `THE OVERRIDE SURFACE` says it is. An operator who picked "the panel's own
 *   colour" should keep picking it after a rebrand, and a frozen `#465fff`
 *   silently stops being that.
 *
 * ## Why they are numbered rather than named
 *
 * Two names were refused. A **hue** — blue, teal, amber — is a lie the moment a
 * fork rebrands, since every one of these resolves through a token the fork
 * owns. A **status** — success, warning, danger — is worse, and `dataviz` is
 * emphatic about exactly this: status colour and categorical colour are
 * different systems, and a palette index must not decide meaning. An operator
 * marking three tiles they check first is doing something categorical; storing
 * that as `danger` invites the next reader, and a fork's own backend, to take it
 * as a claim about the widget's health. The tile already says that in words on a
 * `StatusChip`, which is the half that must not be duplicated in colour.
 *
 * A number claims nothing, and the swatch shows the operator what they are
 * choosing better than any word would.
 *
 * The values are the **categorical** palette in its own order, which is the
 * base's existing answer to "distinguishable colours from the token layer", and
 * reusing it means an accent and a chart series in the same colour mean the same
 * thing rather than colliding by accident.
 */
export const WIDGET_ACCENTS = [
  "accent-1",
  "accent-2",
  "accent-3",
  "accent-4",
  "accent-5",
  "accent-6",
] as const;

export type WidgetAccent = (typeof WIDGET_ACCENTS)[number];

/**
 * Each accent's token, in the categorical order.
 *
 * Deliberately a copy of `CATEGORICAL_TOKENS`' contents rather than an import of
 * it. The chart palette is capped at six by a rule about how many series a
 * reader can match to a legend, and the number of accents an operator may pick
 * from is not that question — folding them together would mean a change to one
 * silently moves the other, which is the drift `catalog-rules.mjs` keeps a
 * second copy to avoid rather than the fold `states.ts` was able to make.
 */
const ACCENT_TOKENS: Record<WidgetAccent, string> = {
  "accent-1": "--color-primary",
  "accent-2": "--color-info",
  "accent-3": "--color-success",
  "accent-4": "--color-warning",
  "accent-5": "--color-danger",
  "accent-6": "--color-foreground-subtle",
};

/**
 * `Object.hasOwn`, not `in`.
 *
 * `in` walks the prototype chain, so `"toString" in ACCENT_TOKENS` is true and
 * this value comes from a server. The first spelling of this function used `in`
 * and its own test caught it: a stored `color` of `toString` was read as an
 * operator's accent and resolved to `var(function toString() …)`, in a style
 * attribute. Own properties only.
 */
export function isWidgetAccent(value: unknown): value is WidgetAccent {
  return typeof value === "string" && Object.hasOwn(ACCENT_TOKENS, value);
}

/**
 * What to paint, from either origin.
 *
 * An accent key becomes a `var()` so it keeps following the theme; anything else
 * goes through the same allowlist parser branding uses, because it arrived at
 * runtime from a server and ends up in a style attribute. Everything else is
 * null, which is a tile with no accent — a working tile.
 *
 * Returned as a CSS value rather than as a resolved colour on purpose. Resolving
 * a token here would need `getComputedStyle`, which is a browser call during
 * render and a value frozen at the moment of the call — the defect
 * `chart-canvas.tsx` had to grow a theme subscription to undo. `var()` re-reads
 * itself.
 */
export function widgetAccentValue(value: string | null | undefined): string | null {
  if (isWidgetAccent(value)) return `var(${ACCENT_TOKENS[value]})`;
  return parseColor(value);
}
