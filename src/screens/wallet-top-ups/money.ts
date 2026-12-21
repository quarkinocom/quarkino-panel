import { formatMoney, formatNumber } from "@/lib/format";
import type { Reading } from "@/lib/pages/binding";

/**
 * An amount the server answered in a currency's smallest unit, in the currency that came
 * with it. A code the formatter has no exponent for is shown as the whole number it is, with
 * the code and a word saying so, never as a figure divided by a guess.
 */
export function money(minor: number, currency: string, { words, locale }: Reading): string {
  try {
    return formatMoney(minor, currency, locale, {
      minor: true,
      word: currency.trim().toUpperCase() === "IRT" ? words("toman") : undefined,
    });
  } catch {
    return words("minor-units", { amount: formatNumber(minor, { locale }), code: currency });
  }
}
