/**
 * The type size one row of stat cards shares.
 *
 * One size for the row, chosen by its longest figure: a card whose money figure
 * had to shrink while its neighbour kept the large size reads as the smaller
 * number being the less important one, and it is not. So the choice is made
 * here, once, from every figure in the row, and handed to each card.
 *
 * It measures digits of the value as sent, not the string the locale will draw
 * — the row is sized before any card has rendered. A money figure is minor
 * units, two digits longer than what is shown, so its threshold is two higher.
 */
export type StatRowSize = "base" | "compact";

export interface StatRowFigure {
  /** `null` is no figure, and it is as wide as a dash. */
  value: number | null;
  currency?: string;
  percent?: boolean;
}

const COMPACT_FROM_DIGITS = 7;
const MINOR_UNIT_DIGITS = 2;

export function statRowSize(figures: readonly StatRowFigure[]): StatRowSize {
  const long = figures.some((figure) => {
    if (figure.value === null || figure.percent) return false;
    const digits = String(Math.trunc(Math.abs(figure.value))).length;
    return digits >= COMPACT_FROM_DIGITS + (figure.currency ? MINOR_UNIT_DIGITS : 0);
  });
  return long ? "compact" : "base";
}
