/**
 * What every catalogue cell shares: the arguments it is called with, and the
 * few helpers more than one of them uses.
 *
 * Split out with the cells themselves — a single 2,300-line `render.tsx` was one
 * file that every component issue had to edit, and fifty of those in parallel is
 * fifty conflicts in the place a dropped line fails nothing.
 */
import * as React from "react";
import { sampleOptions } from "@/catalog/fixtures";
import type { CatalogState } from "@/catalog/types";

export interface RenderArgs {
  state: CatalogState;
  variant: Record<string, string>;
  /** Words for the cell, already translated by the catalogue. */
  t: (key: string) => string;
}

export type CatalogRenderer = (args: RenderArgs) => React.ReactNode;

export const options = sampleOptions;

export const is = (state: CatalogState, ...names: CatalogState[]) => names.includes(state);

/**
 * The item at a position a cell's own construction guarantees, or a failure
 * that names the position.
 *
 * Cells build their lists from fixtures and then reach for "the second step" or
 * "the option `filled` chooses", and the length that makes those exist is a fact
 * about the fixture rather than about the type. Throwing is the honest half of
 * that bargain: a fixture that shrank under a cell would otherwise surface as a
 * property read off `undefined` somewhere inside the component it was handed to.
 */
export function nth<T>(list: readonly T[], index: number): T {
  const item = list[index];
  if (item === undefined) {
    throw new Error(`catalogue cell asked for item ${index} of a list of ${list.length}`);
  }
  return item;
}

/**
 * The item at `index` in a list that repeats for ever — two sample rows
 * standing in for a table of twenty-four, three glyphs across six tones.
 */
export function cycle<T>(list: readonly T[], index: number): T {
  return nth(list, index % list.length);
}

export /**
 * The field props, passed the same way by every control cell.
 *
 * `invalid` and `required` are declared states now rather than a matter of who
 * remembered them, and they are `FormField`'s to render: the error message and
 * the association arrive together, or the red border is decoration.
 *
 * `readOnly` joined them for the same reason one step on. The mark and
 * the announced note live in `FormField`, so a cell that sets its control's
 * `readOnly` and not its field's draws a read-only control under an editable
 * label — which is what every one of these did, and what made a read-only cell
 * indistinguishable from a filled one by eye.
 */
const asField = (state: CatalogState, t: (key: string) => string) => ({
  error: is(state, "invalid") ? t("field-error") : undefined,
  required: is(state, "required"),
  readOnly: is(state, "read-only"),
});

export /**
 * One glyph, three tones. The dot is deliberately the same shape for every
 * severity: the colour and the label carry the difference, and a cell that
 * changed both shape and colour would not show whether the tone is working.
 */
const gridGlyph = (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
    <rect x="1.75" y="1.75" width="5" height="5" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
    <rect x="9.25" y="1.75" width="5" height="5" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
    <rect x="1.75" y="9.25" width="5" height="5" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
    <rect x="9.25" y="9.25" width="5" height="5" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
  </svg>
);

export const listGlyph = (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
    <circle cx="2.5" cy="4" r="1.1" fill="currentColor" />
    <circle cx="2.5" cy="8" r="1.1" fill="currentColor" />
    <circle cx="2.5" cy="12" r="1.1" fill="currentColor" />
    <path d="M6 4h8M6 8h8M6 12h8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);

export const severityGlyph = (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
    <circle cx="8" cy="8" r="5.25" stroke="currentColor" strokeWidth="1.75" />
    <circle cx="8" cy="8" r="2.25" fill="currentColor" />
  </svg>
);
