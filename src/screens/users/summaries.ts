/**
 * What the instance's modules say about a person. The contract leaves the shape
 * open, one member for each module, so each figure is read only if it is there
 * and is what its description says.
 */
export type Summaries = Readonly<Record<string, unknown>>;

type Row = Readonly<Record<string, unknown>>;

const isRow = (value: unknown): value is Row => typeof value === "object" && value !== null;
const member = (from: unknown, key: string): unknown => (isRow(from) ? from[key] : undefined);
const rows = (from: unknown): readonly Row[] => (Array.isArray(from) ? from.filter(isRow) : []);
const whole = (value: unknown): number | null =>
  typeof value === "number" && Number.isInteger(value) ? value : null;

export const ordersOf = (summaries: Summaries | undefined): number | null =>
  whole(member(summaries?.["commerce.orders"], "count"));

const amounts = (from: readonly Row[], key: string) =>
  from.flatMap((row) => {
    const minor = whole(row[key]);
    return typeof row.currency === "string" && minor !== null
      ? [{ currency: row.currency, minor, back: whole(row.refundedMinor) ?? 0 }]
      : [];
  });

export const figuresOf = (summaries: Summaries) => ({
  orders: ordersOf(summaries),
  spent: amounts(rows(member(summaries["commerce.orders"], "spend")), "totalMinor"),
  wallet: amounts(rows(member(summaries["wallet.balances"], "balances")), "balanceMinor"),
});
