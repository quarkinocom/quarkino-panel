import type { Answer } from "@/lib/api/shapes";
import type { Reading } from "@/lib/pages/binding";

type Currency = Answer<"getCurrency">;

/**
 * A price written the way the currency itself writes one: its minor digits, its
 * separators where it has its own, and its symbol on its own side. A currency
 * with no minor unit is shown a larger amount, so its thousands are seen too.
 * The digits are the reader's.
 */
export function samplePrice(currency: Currency, { words, locale }: Reading): string {
  const digits = Math.min(Math.max(currency.minorUnit ?? 2, 0), 8);
  const amount = digits > 0 ? 12 : 12_000;
  const amountText = new Intl.NumberFormat(locale, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })
    .formatToParts(amount)
    .map(({ type, value }) =>
      type === "group"
        ? (currency.thousandSeparator ?? value)
        : type === "decimal"
          ? (currency.decimalSeparator ?? value)
          : value,
    )
    .join("");
  const symbol = currency.symbol || currency.code;
  return words(currency.symbolPosition === "AFTER" ? "sample-after" : "sample-before", {
    symbol,
    amount: amountText,
  });
}
