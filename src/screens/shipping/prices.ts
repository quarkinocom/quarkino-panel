import { majorToMinorUnits, minorToMajorUnits } from "@/lib/format";

/** One price as it is typed: its currency, and the amount in that currency's own units. */
export interface Price {
  currency: string;
  amount: number | null;
}
interface Stored {
  currencyCode: string;
  amountMinor: number;
}

export const pricesOf = (value: unknown): Price[] =>
  Array.isArray(value) ? (value as Price[]) : [];

export const fromStored = (prices: readonly Stored[]): Price[] =>
  prices.map(({ amountMinor, currencyCode }) => ({
    currency: currencyCode,
    amount: minorToMajorUnits(amountMinor, currencyCode),
  }));

export const toStored = (value: unknown): Stored[] =>
  pricesOf(value).map(({ amount, currency }) => ({
    currencyCode: currency,
    amountMinor: majorToMinorUnits(amount ?? 0, currency),
  }));

/** The most the server takes, in the smallest unit of any currency. */
const MOST = 100_000_000;

/** A currency chosen, an amount given (nothing is not free), and no currency twice. */
export function pricesAreValid(value: unknown): boolean {
  const prices = pricesOf(value);
  return (
    prices.every(
      ({ amount, currency }) =>
        currency !== "" &&
        amount !== null &&
        amount >= 0 &&
        majorToMinorUnits(amount, currency) <= MOST,
    ) && new Set(prices.map(({ currency }) => currency)).size === prices.length
  );
}
