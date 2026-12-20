/**
 * The catalogue's state facts that have to exist at runtime.
 *
 * `types.ts` is erased before anything can read it, so a fact about states
 * that a *page* or a *gate* needs at runtime cannot live there. This module is
 * where those go, and it stays pure data for the same reason `meta.ts` does:
 * `scripts/catalog.mjs` imports the data half directly, and anything with
 * React in it is unimportable from a script.
 */
import type { CatalogState } from "./types";

/**
 * States the catalogue labels *try it* rather than rendering a cell into.
 *
 * `hover`, `focus-visible` and `active` belong to the pointer and the
 * keyboard. A matrix can draw a picture of one — a forced `:hover` class — and
 * `component-catalog` refuses that: a picture of a state is not the state, and
 * a cell that lies about which is which is worse than a cell that says it
 * cannot show you. So `CatalogEntryView.tsx` hints, and the browser gate skips.
 *
 * **Declared once and imported**, because it was declared three times:
 * here, in `e2e/state-demonstration.ts`, and in `scripts/catalog-rules.mjs`.
 * Two of the three now read this one. The third cannot — `catalog-rules.mjs`
 * is imported by `catalog-mcp.mjs`, which the MCP server launches as plain
 * `node` with no type stripping — so it keeps its copy and
 * `tests/gates/state-union-parity.test.ts` holds the two together.
 */
export const LIVE_ONLY_STATES: readonly CatalogState[] = ["hover", "focus-visible", "active"];

/**
 * Whether a variant combination is one an entry's overlay covers.
 *
 * The combination arrives as the string `CatalogEntry` stamps on the section —
 * `mode=input`, or `size=sm,tone=danger` — because that is what the page has
 * and what the gate reads back out of the DOM. Parsing it here rather than in
 * either caller is the point: **the *open it* hint and the gate that performs
 * the gesture must not describe different sets**, which is the bargain and
 * the whole reason `overlay` is a declaration instead of a heuristic.
 *
 * No scope means every combination, so an entry that never needed this is
 * unaffected and the field stays opt-in.
 */
export function coversCombination(
  overlay: { only?: Record<string, string[]> } | undefined,
  combination: string,
): boolean {
  const only = overlay?.only;
  if (!only) return true;

  const assigned = new Map(
    combination
      .split(",")
      .filter(Boolean)
      .map((pair) => {
        const at = pair.indexOf("=");
        return [pair.slice(0, at), pair.slice(at + 1)] as const;
      }),
  );

  return Object.entries(only).every(([axis, allowed]) => {
    const value = assigned.get(axis);
    // An axis the combination does not mention cannot exclude it. That is the
    // single-grid case — an entry with no variants renders one section whose
    // key is the empty string — and it is why this is `every` over the scope
    // rather than over the combination.
    return value === undefined || allowed.includes(value);
  });
}
